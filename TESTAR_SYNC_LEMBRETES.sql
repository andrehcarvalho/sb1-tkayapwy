-- =====================================================
-- TESTE: Validar sincronização de lembretes
-- =====================================================

-- ANTES DE APLICAR A CORREÇÃO:
-- Execute este query para ver lembretes que estão inconsistentes

SELECT
  a.id AS appointment_id,
  a.client_name,
  a.date,
  a.start_time,
  a.requires_confirmation AS agendamento_precisa_confirmacao,
  a.status AS agendamento_status,
  r.id AS reminder_id,
  r.status AS lembrete_status,
  r.sent_at AS lembrete_enviado_em,
  r.confirmed_at AS lembrete_confirmado_em,
  CASE
    WHEN a.requires_confirmation = false AND r.status IN ('pending', 'sent') THEN '❌ INCONSISTENTE'
    WHEN a.requires_confirmation = false AND r.status = 'confirmed' THEN '✅ OK'
    WHEN a.requires_confirmation = true THEN '⏳ AGUARDANDO APROVAÇÃO'
    ELSE '❓ OUTRO'
  END AS situacao
FROM appointments a
LEFT JOIN reminder_notifications r ON a.id = r.appointment_id
WHERE r.id IS NOT NULL
ORDER BY a.date DESC, a.start_time DESC
LIMIT 50;

-- =====================================================
-- APÓS APLICAR A CORREÇÃO:
-- Execute novamente o query acima para confirmar que não há mais inconsistências
-- =====================================================

-- TESTE MANUAL: Simular aprovação de agendamento
-- (substitua os IDs pelos seus valores reais)

-- 1. Criar um agendamento de teste (opcional)
/*
INSERT INTO appointments (
  user_id,
  client_name,
  date,
  start_time,
  end_time,
  category,
  professional_name,
  requires_confirmation,
  status
) VALUES (
  'SEU_USER_ID_AQUI',
  'Cliente Teste Sync',
  CURRENT_DATE + INTERVAL '1 day',
  '10:00:00',
  '11:00:00',
  'Teste',
  'Profissional Teste',
  true,
  'pendente'
) RETURNING id;
*/

-- 2. Criar um lembrete para este agendamento (opcional)
/*
INSERT INTO reminder_notifications (
  user_id,
  appointment_id,
  status
) VALUES (
  'SEU_USER_ID_AQUI',
  'ID_DO_AGENDAMENTO_ACIMA',
  'pending'
) RETURNING id;
*/

-- 3. Aprovar o agendamento (simula o que acontece no frontend)
/*
UPDATE appointments
SET requires_confirmation = false, status = 'pendente'
WHERE id = 'ID_DO_AGENDAMENTO_ACIMA';
*/

-- 4. Verificar se o lembrete foi automaticamente confirmado
/*
SELECT
  r.status,
  r.confirmed_at,
  a.requires_confirmation
FROM reminder_notifications r
JOIN appointments a ON r.appointment_id = a.id
WHERE a.id = 'ID_DO_AGENDAMENTO_ACIMA';
-- Esperado: status = 'confirmed', confirmed_at preenchido
*/
