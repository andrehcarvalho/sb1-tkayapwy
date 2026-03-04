/*
  # Fix Reminder Status When Reverting from Confirmado to Pendente

  ## Problem
  When user changes appointment status from "confirmado" back to "pendente" or "agendado",
  the reminder was not being updated back to "pending" status.

  ## Changes
  1. Added Scenario F to sync function:
     - Detects when appointment.status changes FROM 'confirmado' TO another valid status
     - Updates reminder from 'confirmed' back to 'pending'
     - Clears confirmed_at timestamp
     - Sets requires_confirmation to true

  ## Complete Sync Scenarios
     - Scenario A: requires_confirmation true → false → Reminders: 'pending'/'sent' → 'confirmed'
     - Scenario B: requires_confirmation false → true → Reminders: 'confirmed' → 'pending'
     - Scenario C: status → 'cancelado' → Reminders → 'cancelled'
     - Scenario D: status → 'finalizado' → Reminders → 'completed'
     - Scenario E: status → 'confirmado' → Reminders: 'pending'/'sent' → 'confirmed'
     - **Scenario F: status 'confirmado' → 'pendente'/'agendado' → Reminders: 'confirmed' → 'pending' (NEW)**

  ## Security
  - No changes to RLS policies needed
  - All operations use existing security context
*/

-- =====================================================
-- UPDATE SYNC FUNCTION WITH SCENARIO F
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

  -- Scenario F: appointment status changed FROM 'confirmado' to another valid status (NEW)
  -- This handles when user reverts confirmation back to pending/agendado
  IF OLD.status = 'confirmado' AND
     NEW.status NOT IN ('confirmado', 'cancelado', 'finalizado') THEN
    UPDATE reminder_notifications
    SET
      status = 'pending',
      confirmed_at = NULL
    WHERE appointment_id = NEW.id
      AND status = 'confirmed';

    -- Also set requires_confirmation to true to keep data consistent
    NEW.requires_confirmation := true;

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

-- =====================================================
-- BACKFILL: Fix existing reminders where needed
-- =====================================================

-- Fix reminders for appointments that have non-confirmed status
-- but reminders are still 'confirmed'
UPDATE reminder_notifications
SET
  status = 'pending',
  confirmed_at = NULL
WHERE appointment_id IN (
  SELECT id FROM appointments
  WHERE status NOT IN ('confirmado', 'cancelado', 'finalizado')
    AND requires_confirmation = true
)
AND status = 'confirmed';

-- Ensure requires_confirmation is true for non-confirmed appointments
UPDATE appointments
SET requires_confirmation = true
WHERE status NOT IN ('confirmado', 'cancelado', 'finalizado')
  AND requires_confirmation = false;