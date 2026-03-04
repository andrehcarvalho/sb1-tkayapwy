-- =====================================================
-- DIAGNÓSTICO: Verificar Sincronização de Lembretes
-- =====================================================

-- 1. Verificar se o trigger existe
SELECT
  tgname AS trigger_name,
  tgenabled AS enabled,
  proname AS function_name
FROM pg_trigger t
JOIN pg_proc p ON t.tgfoid = p.oid
WHERE tgname = 'sync_reminder_on_appointment_confirmation';

-- 2. Verificar se a função existe
SELECT
  proname AS function_name,
  prosrc AS source_code
FROM pg_proc
WHERE proname = 'sync_reminder_status_on_appointment_confirmation';

-- 3. Buscar agendamentos com requires_confirmation = false e lembretes pendentes/enviados
SELECT
  a.id AS appointment_id,
  a.client_name,
  a.date,
  a.start_time,
  a.requires_confirmation,
  a.status,
  r.id AS reminder_id,
  r.status AS reminder_status,
  r.sent_at,
  r.confirmed_at
FROM appointments a
LEFT JOIN reminder_notifications r ON a.id = r.appointment_id
WHERE a.requires_confirmation = false
  AND r.status IN ('pending', 'sent')
ORDER BY a.date DESC, a.start_time DESC
LIMIT 20;

-- 4. Verificar se há lembretes que deveriam estar confirmados
SELECT
  COUNT(*) AS total_discrepancias,
  COUNT(CASE WHEN r.status = 'pending' THEN 1 END) AS lembretes_pendentes,
  COUNT(CASE WHEN r.status = 'sent' THEN 1 END) AS lembretes_enviados
FROM appointments a
INNER JOIN reminder_notifications r ON a.id = r.appointment_id
WHERE a.requires_confirmation = false
  AND r.status IN ('pending', 'sent');
