/*
  # Correção da Sincronização de Lembretes

  1. Objetivo
    - Corrigir lembretes existentes que deveriam estar confirmados
    - Garantir que o trigger está funcionando corretamente
    - Adicionar correção retroativa para dados inconsistentes

  2. Mudanças
    - Atualiza todos os lembretes de agendamentos já confirmados
    - Recria a função do trigger para garantir que está atualizada
    - Recria o trigger

  3. Segurança
    - Usa COALESCE para preservar confirmed_at existente
    - Filtra apenas lembretes pendentes ou enviados
    - Valida user_id para segurança
*/

-- =====================================================
-- PASSO 1: Corrigir dados existentes
-- =====================================================
-- Atualiza lembretes de agendamentos já confirmados
UPDATE reminder_notifications r
SET
  status = 'confirmed',
  confirmed_at = COALESCE(confirmed_at, now())
FROM appointments a
WHERE r.appointment_id = a.id
  AND a.requires_confirmation = false
  AND r.status IN ('pending', 'sent')
  AND r.user_id = a.user_id;

-- =====================================================
-- PASSO 2: Recriar função do trigger
-- =====================================================
CREATE OR REPLACE FUNCTION sync_reminder_status_on_appointment_confirmation()
RETURNS TRIGGER AS $$
BEGIN
  -- Verificar se requires_confirmation mudou de true para false
  IF OLD.requires_confirmation = true AND NEW.requires_confirmation = false THEN
    -- Atualizar todos os lembretes deste agendamento para confirmado
    UPDATE reminder_notifications
    SET
      status = 'confirmed',
      confirmed_at = COALESCE(confirmed_at, now())
    WHERE
      appointment_id = NEW.id
      AND status IN ('pending', 'sent')
      AND user_id = NEW.user_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- PASSO 3: Recriar trigger
-- =====================================================
DROP TRIGGER IF EXISTS sync_reminder_on_appointment_confirmation ON appointments;

CREATE TRIGGER sync_reminder_on_appointment_confirmation
  AFTER UPDATE ON appointments
  FOR EACH ROW
  WHEN (OLD.requires_confirmation IS DISTINCT FROM NEW.requires_confirmation)
  EXECUTE FUNCTION sync_reminder_status_on_appointment_confirmation();