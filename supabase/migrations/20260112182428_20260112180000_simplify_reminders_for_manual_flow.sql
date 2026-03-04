/*
  # Simplificação do Sistema de Lembretes para Fluxo Manual

  1. Mudanças na Tabela reminder_notifications
    - Remove campo `reminder_type` (não necessário no fluxo manual)
    - Remove campo `scheduled_for` (sem agendamento automático)
    - Remove campo `error_message` (sem integração de API)
    - Simplifica enum de status para apenas: pending, sent, confirmed
    - Remove índice idx_reminder_notifications_scheduled (não mais necessário)

  2. Funções SQL
    - Remove funções não utilizadas: get_pending_reminders, mark_reminder_as_failed
    - Atualiza get_appointments_eligible_for_reminders (7 dias ao invés de 30)
    - Simplifica create_reminder_for_appointment (sem tipo e mensagem customizada)

  3. Propósito
    - Simplificar estrutura para fluxo 100% manual via WhatsApp Web
    - Remover complexidade desnecessária
    - Manter apenas o essencial: criar -> enviar -> confirmar
*/

-- =====================================================
-- REMOVER ÍNDICE DESNECESSÁRIO
-- =====================================================
DROP INDEX IF EXISTS idx_reminder_notifications_scheduled;

-- =====================================================
-- SIMPLIFICAR ESTRUTURA DA TABELA
-- =====================================================

-- Remover coluna reminder_type
ALTER TABLE reminder_notifications
  DROP COLUMN IF EXISTS reminder_type;

-- Remover coluna scheduled_for
ALTER TABLE reminder_notifications
  DROP COLUMN IF EXISTS scheduled_for;

-- Remover coluna error_message
ALTER TABLE reminder_notifications
  DROP COLUMN IF EXISTS error_message;

-- =====================================================
-- ATUALIZAR CONSTRAINT DE STATUS
-- =====================================================

-- Atualizar registros existentes com status 'failed' ou 'cancelled'
UPDATE reminder_notifications
SET status = 'pending'
WHERE status IN ('failed', 'cancelled');

-- Remover constraint antiga
ALTER TABLE reminder_notifications
  DROP CONSTRAINT IF EXISTS reminder_notifications_status_check;

-- Adicionar constraint nova (apenas 3 estados)
ALTER TABLE reminder_notifications
  ADD CONSTRAINT reminder_notifications_status_check
  CHECK (status IN ('pending', 'sent', 'confirmed'));

-- =====================================================
-- REMOVER FUNÇÕES DESNECESSÁRIAS
-- =====================================================
DROP FUNCTION IF EXISTS get_pending_reminders(uuid, integer);
DROP FUNCTION IF EXISTS mark_reminder_as_failed(uuid, uuid, text);

-- =====================================================
-- ATUALIZAR: Buscar agendamentos elegíveis (7 dias)
-- =====================================================
CREATE OR REPLACE FUNCTION get_appointments_eligible_for_reminders(
  p_user_id uuid,
  p_date_from date DEFAULT CURRENT_DATE,
  p_date_to date DEFAULT (CURRENT_DATE + interval '7 days')::date
)
RETURNS TABLE (
  appointment_id uuid,
  client_id uuid,
  client_name text,
  client_phone text,
  client_phone_country text,
  appointment_date date,
  appointment_time time,
  professional_name text,
  services_summary text,
  requires_confirmation boolean,
  status text,
  has_reminder boolean,
  reminder_status text,
  reminder_sent_at timestamptz
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    a.id AS appointment_id,
    a.client_id,
    a.client_name,
    COALESCE(c.phone, '') AS client_phone,
    COALESCE(c.phone_country, 'BR') AS client_phone_country,
    a.date AS appointment_date,
    a.start_time AS appointment_time,
    a.professional_name,
    (
      SELECT string_agg(service_name, ', ' ORDER BY position)
      FROM appointment_services
      WHERE appointment_services.appointment_id = a.id
    ) AS services_summary,
    a.requires_confirmation,
    a.status,
    EXISTS (
      SELECT 1 FROM reminder_notifications rn
      WHERE rn.appointment_id = a.id
    ) AS has_reminder,
    (
      SELECT rn.status
      FROM reminder_notifications rn
      WHERE rn.appointment_id = a.id
      ORDER BY rn.created_at DESC
      LIMIT 1
    ) AS reminder_status,
    (
      SELECT rn.sent_at
      FROM reminder_notifications rn
      WHERE rn.appointment_id = a.id
      ORDER BY rn.created_at DESC
      LIMIT 1
    ) AS reminder_sent_at
  FROM appointments a
  LEFT JOIN clients c ON a.client_id = c.id
  WHERE
    a.user_id = p_user_id
    AND a.date >= p_date_from
    AND a.date <= p_date_to
    AND a.status NOT IN ('cancelado', 'finalizado')
  ORDER BY a.date ASC, a.start_time ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- ATUALIZAR: Criar lembrete simplificado
-- =====================================================
CREATE OR REPLACE FUNCTION create_reminder_for_appointment(
  p_user_id uuid,
  p_appointment_id uuid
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

  -- Gerar mensagem padrão
  v_default_message := 'Olá ' || v_client_name || '! Lembrando do seu agendamento em ' ||
    to_char(v_appointment_date, 'DD/MM/YYYY') || ' às ' ||
    to_char(v_appointment_time, 'HH24:MI') || ' com ' || v_professional_name ||
    '. Por favor, confirme sua presença respondendo SIM.';

  -- Inserir lembrete
  INSERT INTO reminder_notifications (
    appointment_id,
    user_id,
    client_phone,
    client_phone_country,
    status,
    message_text
  ) VALUES (
    p_appointment_id,
    p_user_id,
    v_client_phone,
    v_client_phone_country,
    'pending',
    v_default_message
  )
  RETURNING id INTO v_reminder_id;

  RETURN QUERY SELECT v_reminder_id, true, NULL::text;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;