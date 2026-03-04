/*
  # Correção: Mostrar Todos os Agendamentos na Aba Lembretes

  1. Problema
    - A função estava filtrando apenas agendamentos com `requires_confirmation = true`
    - Isso excluía agendamentos criados manualmente pelo salão
    - Usuários não conseguiam criar lembretes para agendamentos normais

  2. Solução
    - Remover filtro `requires_confirmation = true`
    - Permitir lembretes para TODOS os agendamentos futuros não cancelados/finalizados
    - Manter validações importantes (status, datas, telefone)

  3. Impacto
    - ✅ Todos os agendamentos futuros aparecem na aba Lembretes
    - ✅ Sistema mais útil e flexível
    - ✅ Validação de telefone continua na criação do lembrete
    - ✅ Não quebra funcionalidade existente
*/

-- =====================================================
-- FUNÇÃO: Buscar agendamentos elegíveis para lembretes
-- Versão corrigida sem filtro requires_confirmation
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
    -- REMOVIDO: AND a.requires_confirmation = true
  ORDER BY a.date ASC, a.start_time ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;