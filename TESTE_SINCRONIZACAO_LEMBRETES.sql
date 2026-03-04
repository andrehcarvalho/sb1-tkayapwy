-- =====================================================
-- TESTE: Sincronização Automática Agendamento <-> Lembrete
-- =====================================================

-- Este script testa se a sincronização automática está funcionando
-- Execute no SQL Editor do Supabase para validar

-- 1. Buscar um agendamento pendente com lembrete
SELECT
  a.id as appointment_id,
  a.client_name,
  a.requires_confirmation,
  a.status as appointment_status,
  rn.id as reminder_id,
  rn.status as reminder_status,
  rn.confirmed_at
FROM appointments a
LEFT JOIN reminder_notifications rn ON rn.appointment_id = a.id
WHERE a.requires_confirmation = true
LIMIT 1;

-- 2. Testar aprovação de agendamento (substitua o UUID pelo ID real do teste acima)
-- UPDATE appointments
-- SET requires_confirmation = false
-- WHERE id = 'SEU-UUID-AQUI';

-- 3. Verificar se o lembrete foi atualizado automaticamente
-- SELECT
--   rn.id,
--   rn.status,
--   rn.confirmed_at,
--   rn.updated_at
-- FROM reminder_notifications rn
-- WHERE rn.appointment_id = 'SEU-UUID-AQUI';

-- Resultado esperado:
-- - status deve ser 'confirmed'
-- - confirmed_at deve ter timestamp
-- - updated_at deve ter sido atualizado

-- =====================================================
-- VALIDAÇÃO DO TRIGGER
-- =====================================================

-- Verificar se o trigger foi criado corretamente
SELECT
  trigger_name,
  event_manipulation,
  event_object_table,
  action_statement
FROM information_schema.triggers
WHERE trigger_name = 'sync_reminder_on_appointment_confirmation';

-- Verificar se a função foi criada
SELECT
  routine_name,
  routine_type
FROM information_schema.routines
WHERE routine_name = 'sync_reminder_status_on_appointment_confirmation';
