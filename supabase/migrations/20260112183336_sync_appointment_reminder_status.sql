/*
  # Sincronização Automática entre Agendamentos e Lembretes

  1. Objetivo
    - Sincronizar automaticamente o status do lembrete quando o agendamento é confirmado
    - Eliminar necessidade de confirmar em dois lugares separados
    - Quando aprovar agendamento (requires_confirmation: false), marca lembrete como confirmado

  2. Implementação
    - Trigger AFTER UPDATE na tabela appointments
    - Detecta quando requires_confirmation muda de true para false
    - Atualiza automaticamente todos os lembretes associados para status 'confirmed'
    - Define confirmed_at com timestamp atual

  3. Cenários Cobertos
    - Aprovar agendamento antes de enviar lembrete: lembrete já fica confirmado
    - Aprovar agendamento depois de enviar lembrete: lembrete é atualizado para confirmado
    - Múltiplos lembretes por agendamento: todos são atualizados

  4. Atualização de Funções
    - Atualizar mark_reminder_as_confirmed para aceitar status 'pending' e 'sent'
    - Permitir confirmar lembretes que ainda não foram enviados
*/

-- =====================================================
-- ATUALIZAR FUNÇÃO: Permitir confirmar lembretes pendentes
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
    AND status IN ('pending', 'sent');

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- FUNÇÃO: Sincronizar status do lembrete com agendamento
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
-- TRIGGER: Sincronizar automaticamente na aprovação
-- =====================================================
DROP TRIGGER IF EXISTS sync_reminder_on_appointment_confirmation ON appointments;

CREATE TRIGGER sync_reminder_on_appointment_confirmation
  AFTER UPDATE ON appointments
  FOR EACH ROW
  WHEN (OLD.requires_confirmation IS DISTINCT FROM NEW.requires_confirmation)
  EXECUTE FUNCTION sync_reminder_status_on_appointment_confirmation();
