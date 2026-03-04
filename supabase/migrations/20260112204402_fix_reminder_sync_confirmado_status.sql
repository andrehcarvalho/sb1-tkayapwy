/*
  # Fix Reminder Sync for "Confirmado" Status

  ## Problem
  When user manually changes appointment status to "confirmado" in the UI,
  the reminder was not being updated to "confirmed" status.

  ## Changes
  1. Added Scenario E to sync function:
     - Detects when appointment.status changes to 'confirmado'
     - Updates reminder from 'pending'/'sent' to 'confirmed'
     - Sets confirmed_at timestamp

  2. Updated Sync Scenarios:
     - Scenario A: requires_confirmation true → false → Reminders: 'pending'/'sent' → 'confirmed'
     - Scenario B: requires_confirmation false → true → Reminders: 'confirmed' → 'pending'
     - Scenario C: status → 'cancelado' → Reminders → 'cancelled'
     - Scenario D: status → 'finalizado' → Reminders → 'completed'
     - **Scenario E: status → 'confirmado' → Reminders: 'pending'/'sent' → 'confirmed' (NEW)**

  3. Backfill:
     - Fix existing reminders where appointment.status = 'confirmado' but reminder is still 'pending'

  ## Security
  - No changes to RLS policies needed
  - All operations use existing security context
*/

-- =====================================================
-- 1. UPDATE SYNC FUNCTION WITH SCENARIO E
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

  -- Scenario E: appointment status changed to 'confirmado' (NEW)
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

-- =====================================================
-- 2. TRIGGER REMAINS THE SAME (already correct)
-- =====================================================
-- No need to recreate, it already triggers on status changes

-- =====================================================
-- 3. BACKFILL EXISTING DATA
-- =====================================================

-- Fix reminders for appointments that already have status = 'confirmado'
-- but reminders are still 'pending' or 'sent'
UPDATE reminder_notifications
SET
  status = 'confirmed',
  confirmed_at = NOW()
WHERE appointment_id IN (
  SELECT id FROM appointments
  WHERE status = 'confirmado'
    AND status NOT IN ('cancelado', 'finalizado')
)
AND status IN ('pending', 'sent');

-- Also ensure requires_confirmation is false for confirmado appointments
UPDATE appointments
SET requires_confirmation = false
WHERE status = 'confirmado'
  AND requires_confirmation = true;
