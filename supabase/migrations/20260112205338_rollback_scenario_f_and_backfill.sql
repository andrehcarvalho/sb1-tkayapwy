/*
  # Rollback: Remove Scenario F and Problematic Backfill

  ## Problem
  The previous migration introduced breaking changes:
  1. Scenario F automatically sets requires_confirmation = true when reverting from 'confirmado'
  2. Backfill forced ALL non-confirmed appointments to have requires_confirmation = true
  
  This breaks existing working logic where appointments don't always need confirmation.

  ## Changes
  1. Remove Scenario F from sync function
  2. Restore function to previous working state
  3. Keep only scenarios A, B, C, D, E that were working correctly
  
  ## Security
  - No changes to RLS policies needed
  - All operations use existing security context
*/

-- =====================================================
-- RESTORE SYNC FUNCTION WITHOUT SCENARIO F
-- =====================================================

CREATE OR REPLACE FUNCTION sync_reminder_status_on_appointment_change()
RETURNS TRIGGER AS $$
BEGIN
  -- Scenario A: requires_confirmation changed from TRUE to FALSE (appointment was confirmed)
  IF OLD.requires_confirmation = true AND NEW.requires_confirmation = false THEN
    UPDATE reminder_notifications
    SET
      status = 'confirmed',
      confirmed_at = NOW()
    WHERE appointment_id = NEW.id
      AND status IN ('pending', 'sent');

    RETURN NEW;
  END IF;

  -- Scenario B: requires_confirmation changed from FALSE to TRUE (confirmation was reverted)
  IF OLD.requires_confirmation = false AND NEW.requires_confirmation = true THEN
    UPDATE reminder_notifications
    SET
      status = 'pending',
      confirmed_at = NULL
    WHERE appointment_id = NEW.id
      AND status = 'confirmed';

    RETURN NEW;
  END IF;

  -- Scenario E: appointment status changed to 'confirmado'
  -- This handles manual status changes in the UI dropdown
  IF NEW.status = 'confirmado' AND OLD.status != 'confirmado' THEN
    UPDATE reminder_notifications
    SET
      status = 'confirmed',
      confirmed_at = NOW()
    WHERE appointment_id = NEW.id
      AND status IN ('pending', 'sent');

    -- Also set requires_confirmation to false to keep data consistent
    NEW.requires_confirmation := false;

    RETURN NEW;
  END IF;

  -- Scenario C: appointment status changed to 'cancelado'
  IF NEW.status = 'cancelado' AND OLD.status != 'cancelado' THEN
    UPDATE reminder_notifications
    SET status = 'cancelled'
    WHERE appointment_id = NEW.id
      AND status IN ('pending', 'sent', 'confirmed');

    RETURN NEW;
  END IF;

  -- Scenario D: appointment status changed to 'finalizado'
  IF NEW.status = 'finalizado' AND OLD.status != 'finalizado' THEN
    UPDATE reminder_notifications
    SET status = 'completed'
    WHERE appointment_id = NEW.id
      AND status IN ('pending', 'sent', 'confirmed', 'cancelled');

    RETURN NEW;
  END IF;

  -- If appointment status changes FROM 'cancelado' or 'finalizado' back to another status
  -- Revert reminders to pending if they were cancelled/completed
  IF (OLD.status IN ('cancelado', 'finalizado')) AND
     (NEW.status NOT IN ('cancelado', 'finalizado')) THEN
    UPDATE reminder_notifications
    SET
      status = CASE
        WHEN NEW.requires_confirmation = false OR NEW.status = 'confirmado' THEN 'confirmed'
        ELSE 'pending'
      END,
      confirmed_at = CASE
        WHEN NEW.requires_confirmation = false OR NEW.status = 'confirmado' THEN NOW()
        ELSE NULL
      END
    WHERE appointment_id = NEW.id
      AND status IN ('cancelled', 'completed');

    RETURN NEW;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
