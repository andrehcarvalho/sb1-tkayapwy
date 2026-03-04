/*
  # Complete Bidirectional Reminder Sync System

  ## Overview
  Implements full bidirectional synchronization between appointments and reminder notifications.
  Reminders now automatically update their status based on ALL appointment status changes.

  ## Changes

  1. New Status
    - Added "completed" status to reminder_notifications table for finalized appointments

  2. Enhanced Sync Function
    - Detects requires_confirmation changes (true → false and false → true)
    - Detects appointment status changes to 'cancelado' or 'finalizado'
    - Updates reminder status appropriately for each scenario

  3. Sync Scenarios
    - Scenario A: requires_confirmation true → false
      → Reminders: 'pending'/'sent' → 'confirmed'
    - Scenario B: requires_confirmation false → true
      → Reminders: 'confirmed' → 'pending'
    - Scenario C: appointment status → 'cancelado'
      → All active reminders → 'cancelled'
    - Scenario D: appointment status → 'finalizado'
      → All active reminders → 'completed'

  4. Query Updates
    - get_appointments_with_reminders excludes 'completed' reminders from count
    - Only active reminders (pending, sent, confirmed, cancelled) shown in UI

  ## Security
    - No changes to RLS policies needed
    - All operations use existing security context
*/

-- =====================================================
-- 1. ADD "completed" STATUS TO reminder_notifications
-- =====================================================

-- Drop existing constraint if it exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'reminder_notifications_status_check'
    AND table_name = 'reminder_notifications'
  ) THEN
    ALTER TABLE reminder_notifications DROP CONSTRAINT reminder_notifications_status_check;
  END IF;
END $$;

-- Add new constraint with 'completed' status
ALTER TABLE reminder_notifications
ADD CONSTRAINT reminder_notifications_status_check
CHECK (status IN ('pending', 'sent', 'confirmed', 'cancelled', 'completed'));

-- =====================================================
-- 2. CREATE COMPREHENSIVE SYNC FUNCTION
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
        WHEN NEW.requires_confirmation = false THEN 'confirmed'
        ELSE 'pending'
      END,
      confirmed_at = CASE
        WHEN NEW.requires_confirmation = false THEN NOW()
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
-- 3. DROP AND RECREATE TRIGGER
-- =====================================================

-- Drop old trigger if exists
DROP TRIGGER IF EXISTS sync_reminder_status_on_appointment_confirmation ON appointments;

-- Create new comprehensive trigger
CREATE TRIGGER sync_reminder_status_on_appointment_change
  AFTER UPDATE ON appointments
  FOR EACH ROW
  WHEN (
    -- Trigger only when relevant fields change
    OLD.requires_confirmation IS DISTINCT FROM NEW.requires_confirmation OR
    OLD.status IS DISTINCT FROM NEW.status
  )
  EXECUTE FUNCTION sync_reminder_status_on_appointment_change();

-- =====================================================
-- 4. UPDATE get_appointments_with_reminders FUNCTION
-- =====================================================

CREATE OR REPLACE FUNCTION get_appointments_with_reminders(p_user_id uuid)
RETURNS TABLE (
  appointment_id uuid,
  client_name text,
  client_phone text,
  appointment_date date,
  appointment_time time,
  requires_confirmation boolean,
  appointment_status text,
  reminder_count bigint,
  pending_count bigint,
  sent_count bigint,
  confirmed_count bigint
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    a.id AS appointment_id,
    a.client_name,
    COALESCE(c.phone, '') AS client_phone,
    a.date AS appointment_date,
    a.start_time AS appointment_time,
    a.requires_confirmation,
    a.status AS appointment_status,
    COUNT(rn.id) AS reminder_count,
    COUNT(rn.id) FILTER (WHERE rn.status = 'pending') AS pending_count,
    COUNT(rn.id) FILTER (WHERE rn.status = 'sent') AS sent_count,
    COUNT(rn.id) FILTER (WHERE rn.status = 'confirmed') AS confirmed_count
  FROM appointments a
  LEFT JOIN clients c ON a.client_id = c.id
  LEFT JOIN reminder_notifications rn ON a.id = rn.appointment_id
    -- Only count active reminders (exclude 'completed' and optionally 'cancelled')
    AND rn.status IN ('pending', 'sent', 'confirmed', 'cancelled')
  WHERE a.user_id = p_user_id
    AND a.date >= CURRENT_DATE
    -- Only show appointments that are not finalized
    AND a.status NOT IN ('finalizado')
  GROUP BY a.id, a.client_name, c.phone, a.date, a.start_time, a.requires_confirmation, a.status
  ORDER BY a.date ASC, a.start_time ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================
-- 5. CREATE INDEX FOR PERFORMANCE
-- =====================================================

-- Index for faster reminder lookups by appointment and status
CREATE INDEX IF NOT EXISTS idx_reminder_notifications_appointment_status
ON reminder_notifications(appointment_id, status);

-- Index for faster appointment queries by status and date
CREATE INDEX IF NOT EXISTS idx_appointments_status_date
ON appointments(user_id, status, date);

-- =====================================================
-- 6. BACKFILL EXISTING DATA (OPTIONAL)
-- =====================================================

-- Mark reminders as 'completed' for appointments that are already 'finalizado'
UPDATE reminder_notifications
SET status = 'completed'
WHERE appointment_id IN (
  SELECT id FROM appointments WHERE status = 'finalizado'
)
AND status NOT IN ('completed');

-- Mark reminders as 'cancelled' for appointments that are already 'cancelado'
UPDATE reminder_notifications
SET status = 'cancelled'
WHERE appointment_id IN (
  SELECT id FROM appointments WHERE status = 'cancelado'
)
AND status NOT IN ('cancelled', 'completed');

-- Mark reminders as 'confirmed' for appointments where requires_confirmation = false
-- but only if appointment is still active (not cancelled or finalized)
UPDATE reminder_notifications
SET
  status = 'confirmed',
  confirmed_at = NOW()
WHERE appointment_id IN (
  SELECT id FROM appointments
  WHERE requires_confirmation = false
    AND status NOT IN ('cancelado', 'finalizado')
)
AND status IN ('pending', 'sent');