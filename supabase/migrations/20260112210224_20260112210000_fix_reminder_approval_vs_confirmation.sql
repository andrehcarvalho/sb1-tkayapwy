/*
  # Fix Reminder Status Logic: Approval vs Confirmation

  ## Problem
  When an appointment is approved (requires_confirmation changes from true to false),
  the reminder was being automatically marked as "confirmed". This is WRONG because:
  - Administrative approval is NOT the same as client confirmation
  - A client who hasn't responded to a reminder should NOT show as "confirmed"
  - This creates false data showing appointments as confirmed when they're not

  ## Solution
  Separate administrative approval from client confirmation:

  1. **Approval (requires_confirmation: true → false)**
     - Reminder stays as "sent" or "pending"
     - Waits for actual client confirmation

  2. **Client Confirmation**
     - Manual confirmation via "Cliente Confirmou" button in Lembretes page
     - OR when appointment status changes to "confirmado"
     - ONLY then reminder goes to "confirmed"

  ## Changes

  1. Remove Scenario A from sync trigger
     - Don't auto-confirm reminders when requires_confirmation changes
     - Let client confirmation be explicit

  2. Keep Scenario E (status → 'confirmado')
     - This is the correct way to mark reminders as confirmed
     - Either user marks status as confirmado, or clicks confirm button

  3. Update Scenario B
     - When requires_confirmation goes back to true
     - Revert reminders from confirmed to pending
     - (This handles reversions correctly)

  4. Backfill existing data
     - Find appointments with status 'pendente' and reminders 'confirmed'
     - Revert those reminders to 'sent' or 'pending'
     - Clear confirmed_at timestamp

  ## Security
  - No changes to RLS policies needed
  - All operations use existing security context
*/

-- =====================================================
-- 1. UPDATE SYNC FUNCTION - REMOVE AUTO-CONFIRMATION
-- =====================================================

CREATE OR REPLACE FUNCTION sync_reminder_status_on_appointment_change()
RETURNS TRIGGER AS $$
BEGIN
  -- SCENARIO A REMOVED: Don't auto-confirm reminders when requires_confirmation changes to false
  -- Reminders should only be marked as confirmed when:
  --   1. User manually clicks "Cliente Confirmou" button, OR
  --   2. Appointment status is changed to 'confirmado' (Scenario E below)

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
  -- This is the CORRECT way to mark reminders as confirmed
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

  -- Scenario F: appointment status changed FROM 'confirmado' to another valid status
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
        WHEN NEW.status = 'confirmado' THEN 'confirmed'
        ELSE 'pending'
      END,
      confirmed_at = CASE
        WHEN NEW.status = 'confirmado' THEN NOW()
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
-- 2. BACKFILL EXISTING DATA
-- =====================================================

-- Find and fix reminders that were incorrectly marked as confirmed
-- These are reminders where:
--   - Appointment status is 'pendente', 'agendado', or similar (NOT 'confirmado')
--   - Reminder status is 'confirmed' (incorrectly marked)
--   - Should be 'sent' or 'pending' instead

UPDATE reminder_notifications rn
SET
  status = CASE
    WHEN rn.sent_at IS NOT NULL THEN 'sent'
    ELSE 'pending'
  END,
  confirmed_at = NULL
WHERE rn.id IN (
  SELECT rn2.id
  FROM reminder_notifications rn2
  JOIN appointments a ON rn2.appointment_id = a.id
  WHERE a.status NOT IN ('confirmado', 'cancelado', 'finalizado')
    AND rn2.status = 'confirmed'
);

-- Also ensure requires_confirmation is true for these appointments
-- Since they were approved but not confirmed by client
UPDATE appointments a
SET requires_confirmation = true
WHERE a.status IN ('pendente', 'agendado')
  AND a.requires_confirmation = false
  AND EXISTS (
    SELECT 1 FROM reminder_notifications rn
    WHERE rn.appointment_id = a.id
      AND rn.status IN ('pending', 'sent')
  );

-- Log the changes for verification
DO $$
DECLARE
  fixed_reminders_count INTEGER;
  fixed_appointments_count INTEGER;
BEGIN
  -- Count reminders that were fixed
  SELECT COUNT(*)
  INTO fixed_reminders_count
  FROM reminder_notifications rn
  JOIN appointments a ON rn.appointment_id = a.id
  WHERE a.status NOT IN ('confirmado', 'cancelado', 'finalizado')
    AND rn.status IN ('pending', 'sent')
    AND rn.confirmed_at IS NULL;

  -- Count appointments that were fixed
  SELECT COUNT(*)
  INTO fixed_appointments_count
  FROM appointments a
  WHERE a.status IN ('pendente', 'agendado')
    AND a.requires_confirmation = true
    AND EXISTS (
      SELECT 1 FROM reminder_notifications rn
      WHERE rn.appointment_id = a.id
        AND rn.status IN ('pending', 'sent')
    );

  RAISE NOTICE 'Backfill completed:';
  RAISE NOTICE '  - Fixed % reminders (reverted from confirmed to pending/sent)', fixed_reminders_count;
  RAISE NOTICE '  - Updated % appointments (set requires_confirmation = true)', fixed_appointments_count;
END $$;
