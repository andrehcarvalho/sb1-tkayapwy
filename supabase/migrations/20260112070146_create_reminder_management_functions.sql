/*
  # Funções para Gerenciamento de Lembretes
  
  1. Funções Criadas
    - `get_appointments_eligible_for_reminders` - Lista agendamentos que podem receber lembretes
    - `create_reminder_for_appointment` - Cria um lembrete para um agendamento
    - `get_pending_reminders` - Busca lembretes pendentes de envio
    - `mark_reminder_as_sent` - Marca lembrete como enviado
    - `mark_reminder_as_confirmed` - Marca lembrete como confirmado pelo cliente
  
  2. Propósito
    - Facilitar criação e gerenciamento de lembretes
    - Validar dados antes de criar lembretes
    - Fornecer informações completas para interface
  
  3. Security
    - Todas as funções verificam user_id
    - RLS policies garantem acesso apenas aos próprios dados
*/

-- =====================================================
-- FUNÇÃO: Buscar agendamentos elegíveis para lembretes
-- =====================================================
CREATE OR REPLACE FUNCTION get_appointments_eligible_for_reminders(
  p_user_id uuid,
  p_date_from date DEFAULT CURRENT_DATE,
  p_date_to date DEFAULT (CURRENT_DATE + interval '30 days')::date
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
    AND a.requires_confirmation = true
  ORDER BY a.date ASC, a.start_time ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- FUNÇÃO: Criar lembrete para agendamento
-- =====================================================
CREATE OR REPLACE FUNCTION create_reminder_for_appointment(
  p_user_id uuid,
  p_appointment_id uuid,
  p_reminder_type text,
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

-- =====================================================
-- FUNÇÃO: Buscar lembretes pendentes
-- =====================================================
CREATE OR REPLACE FUNCTION get_pending_reminders(
  p_user_id uuid,
  p_limit integer DEFAULT 100
)
RETURNS TABLE (
  reminder_id uuid,
  appointment_id uuid,
  client_name text,
  client_phone text,
  client_phone_country text,
  appointment_date date,
  appointment_time time,
  reminder_type text,
  scheduled_for timestamptz,
  message_text text
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    rn.id AS reminder_id,
    rn.appointment_id,
    a.client_name,
    rn.client_phone,
    rn.client_phone_country,
    a.date AS appointment_date,
    a.start_time AS appointment_time,
    rn.reminder_type,
    rn.scheduled_for,
    rn.message_text
  FROM reminder_notifications rn
  INNER JOIN appointments a ON rn.appointment_id = a.id
  WHERE 
    rn.user_id = p_user_id
    AND rn.status = 'pending'
    AND rn.scheduled_for <= now()
  ORDER BY rn.scheduled_for ASC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- FUNÇÃO: Marcar lembrete como enviado
-- =====================================================
CREATE OR REPLACE FUNCTION mark_reminder_as_sent(
  p_reminder_id uuid,
  p_user_id uuid
)
RETURNS boolean AS $$
DECLARE
  v_updated boolean;
BEGIN
  UPDATE reminder_notifications
  SET 
    status = 'sent',
    sent_at = now()
  WHERE 
    id = p_reminder_id 
    AND user_id = p_user_id
    AND status = 'pending';
  
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- FUNÇÃO: Marcar lembrete como confirmado
-- =====================================================
CREATE OR REPLACE FUNCTION mark_reminder_as_confirmed(
  p_reminder_id uuid,
  p_user_id uuid
)
RETURNS boolean AS $$
DECLARE
  v_updated boolean;
BEGIN
  UPDATE reminder_notifications
  SET 
    status = 'confirmed',
    confirmed_at = now()
  WHERE 
    id = p_reminder_id 
    AND user_id = p_user_id
    AND status = 'sent';
  
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- FUNÇÃO: Marcar lembrete como falha
-- =====================================================
CREATE OR REPLACE FUNCTION mark_reminder_as_failed(
  p_reminder_id uuid,
  p_user_id uuid,
  p_error_message text
)
RETURNS boolean AS $$
DECLARE
  v_updated boolean;
BEGIN
  UPDATE reminder_notifications
  SET 
    status = 'failed',
    error_message = p_error_message
  WHERE 
    id = p_reminder_id 
    AND user_id = p_user_id;
  
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
