-- =====================================================
-- CORREÇÃO: Sincronização de Lembretes
-- =====================================================

-- PASSO 1: Corrigir lembretes existentes que deveriam estar confirmados
-- Atualiza todos os lembretes de agendamentos já confirmados
UPDATE reminder_notifications r
SET
  status = 'confirmed',
  confirmed_at = COALESCE(confirmed_at, now())
FROM appointments a
WHERE r.appointment_id = a.id
  AND a.requires_confirmation = false
  AND r.status IN ('pending', 'sent')
  AND r.user_id = a.user_id;

-- PASSO 2: Verificar quantos foram corrigidos
SELECT
  COUNT(*) AS total_corrigidos
FROM reminder_notifications r
INNER JOIN appointments a ON r.appointment_id = a.id
WHERE a.requires_confirmation = false
  AND r.status = 'confirmed'
  AND r.confirmed_at IS NOT NULL;

-- PASSO 3: Recriar a função do trigger com melhor logging
CREATE OR REPLACE FUNCTION sync_reminder_status_on_appointment_confirmation()
RETURNS TRIGGER AS $$
BEGIN
  -- Log para debug (remover em produção se desejar)
  RAISE NOTICE 'Trigger executado: appointment_id=%, OLD.requires_confirmation=%, NEW.requires_confirmation=%',
    NEW.id, OLD.requires_confirmation, NEW.requires_confirmation;

  -- Verificar se requires_confirmation mudou de true para false
  IF OLD.requires_confirmation = true AND NEW.requires_confirmation = false THEN
    -- Log antes da atualização
    RAISE NOTICE 'Atualizando lembretes para appointment_id=%', NEW.id;

    -- Atualizar todos os lembretes deste agendamento para confirmado
    UPDATE reminder_notifications
    SET
      status = 'confirmed',
      confirmed_at = COALESCE(confirmed_at, now())
    WHERE
      appointment_id = NEW.id
      AND status IN ('pending', 'sent')
      AND user_id = NEW.user_id;

    -- Log após atualização
    RAISE NOTICE 'Lembretes atualizados: %', FOUND;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- PASSO 4: Recriar o trigger
DROP TRIGGER IF EXISTS sync_reminder_on_appointment_confirmation ON appointments;

CREATE TRIGGER sync_reminder_on_appointment_confirmation
  AFTER UPDATE ON appointments
  FOR EACH ROW
  WHEN (OLD.requires_confirmation IS DISTINCT FROM NEW.requires_confirmation)
  EXECUTE FUNCTION sync_reminder_status_on_appointment_confirmation();

-- PASSO 5: Verificar se o trigger foi criado
SELECT
  tgname AS trigger_name,
  tgenabled AS enabled,
  CASE tgenabled
    WHEN 'O' THEN 'Enabled'
    WHEN 'D' THEN 'Disabled'
    ELSE 'Unknown'
  END AS status_description
FROM pg_trigger
WHERE tgname = 'sync_reminder_on_appointment_confirmation';
