/*
  # Criar Versão Final da Função create_reminder_for_appointment

  ## Nova Função

  Versão única e simplificada com:
  - p_user_id (uuid, obrigatório)
  - p_appointment_id (uuid, obrigatório)
  - p_message_text (text, opcional)

  ## Comportamento

  - Sempre cria lembretes tipo 'manual'
  - Sempre agenda para envio imediato (now())
  - Gera mensagem padrão se não fornecida
  - Valida existência de agendamento e telefone

  ## Security

  - SECURITY DEFINER para acesso controlado
  - Valida user_id em todas as queries
*/

CREATE FUNCTION create_reminder_for_appointment(
  p_user_id uuid,
  p_appointment_id uuid,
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

  -- Gerar mensagem padrão se não foi fornecida
  IF p_message_text IS NULL THEN
    v_default_message := 'Olá ' || v_client_name || '! Lembrando do seu agendamento em ' ||
      to_char(v_appointment_date, 'DD/MM/YYYY') || ' às ' ||
      to_char(v_appointment_time, 'HH24:MI') || ' com ' || v_professional_name ||
      '. Por favor, confirme sua presença respondendo SIM.';
  ELSE
    v_default_message := p_message_text;
  END IF;

  -- Inserir lembrete (sempre tipo 'manual' e envio imediato)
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
    'manual',
    now(),
    v_default_message
  )
  RETURNING id INTO v_reminder_id;

  RETURN QUERY SELECT v_reminder_id, true, NULL::text;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
