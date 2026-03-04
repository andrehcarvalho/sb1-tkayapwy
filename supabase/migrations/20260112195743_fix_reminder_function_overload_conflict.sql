/*
  # Corrigir Conflito de Sobrecarga da Função create_reminder_for_appointment

  ## Problema
  
  Existem múltiplas versões da função `create_reminder_for_appointment` com assinaturas
  diferentes, causando erro de ambiguidade:
  - Uma versão com 2 parâmetros obrigatórios
  - Uma versão com 4 parâmetros (2 com DEFAULT)
  
  Quando chamada com 2 argumentos, o PostgreSQL não consegue escolher qual usar.

  ## Solução
  
  1. Remover TODAS as versões antigas da função (independente da assinatura)
  2. Criar apenas UMA versão nova com parâmetros DEFAULT corretos

  ## Mudanças
  
  - Remove todas as variantes de `create_reminder_for_appointment`
  - Cria versão única com parâmetros opcionais (DEFAULT)
*/

-- =====================================================
-- Remover todas as versões antigas da função
-- =====================================================

-- Remover versão com 2 parâmetros se existir
DROP FUNCTION IF EXISTS create_reminder_for_appointment(uuid, uuid);

-- Remover versão com 3 parâmetros se existir  
DROP FUNCTION IF EXISTS create_reminder_for_appointment(uuid, uuid, text);

-- Remover versão com 4 parâmetros se existir
DROP FUNCTION IF EXISTS create_reminder_for_appointment(uuid, uuid, text, text);

-- =====================================================
-- Criar versão única e limpa com parâmetros DEFAULT
-- =====================================================

CREATE FUNCTION create_reminder_for_appointment(
  p_user_id uuid,
  p_appointment_id uuid,
  p_reminder_type text DEFAULT 'manual',
  p_message_text text DEFAULT NULL
)
RETURNS TABLE (
  reminder_id uuid,
  success boolean,
  error_message text
) AS $$
DECLARE
  v_appointment_date date;
  v_appointment_time time;
  v_client_phone text;
  v_client_phone_country text;
  v_scheduled_for timestamptz;
  v_default_message text;
  v_client_name text;
  v_professional_name text;
  v_reminder_id uuid;
BEGIN
  -- Buscar dados do agendamento
  SELECT 
    a.date,
    a.start_time,
    a.client_name,
    a.professional_name,
    COALESCE(c.phone, ''),
    COALESCE(c.phone_country, 'BR')
  INTO 
    v_appointment_date,
    v_appointment_time,
    v_client_name,
    v_professional_name,
    v_client_phone,
    v_client_phone_country
  FROM appointments a
  LEFT JOIN clients c ON a.client_id = c.id
  WHERE a.id = p_appointment_id AND a.user_id = p_user_id;

  -- Validar se agendamento existe
  IF NOT FOUND THEN
    RETURN QUERY SELECT NULL::uuid, false, 'Agendamento não encontrado'::text;
    RETURN;
  END IF;

  -- Validar se tem telefone
  IF v_client_phone = '' OR v_client_phone IS NULL THEN
    RETURN QUERY SELECT NULL::uuid, false, 'Cliente não possui telefone cadastrado'::text;
    RETURN;
  END IF;

  -- Calcular horário de envio baseado no tipo
  IF p_reminder_type = '24h_before' THEN
    v_scheduled_for := (v_appointment_date || ' ' || v_appointment_time)::timestamptz - interval '24 hours';
  ELSIF p_reminder_type = '3h_before' THEN
    v_scheduled_for := (v_appointment_date || ' ' || v_appointment_time)::timestamptz - interval '3 hours';
  ELSE -- manual
    v_scheduled_for := now();
  END IF;

  -- Gerar mensagem padrão se não foi fornecida
  IF p_message_text IS NULL THEN
    v_default_message := 'Olá ' || v_client_name || '! Lembrando do seu agendamento em ' || 
      to_char(v_appointment_date, 'DD/MM/YYYY') || ' às ' || 
      to_char(v_appointment_time, 'HH24:MI') || ' com ' || v_professional_name || 
      '. Por favor, confirme sua presença respondendo SIM.';
  ELSE
    v_default_message := p_message_text;
  END IF;

  -- Inserir lembrete
  INSERT INTO reminder_notifications (
    appointment_id,
    user_id,
    client_phone,
    client_phone_country,
    status,
    reminder_type,
    scheduled_for,
    message_text
  ) VALUES (
    p_appointment_id,
    p_user_id,
    v_client_phone,
    v_client_phone_country,
    'pending',
    p_reminder_type,
    v_scheduled_for,
    v_default_message
  )
  RETURNING id INTO v_reminder_id;

  RETURN QUERY SELECT v_reminder_id, true, NULL::text;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;