/*
  # Fix Reminder Sync for Manual Confirmations

  ## Problem
  When a professional confirms an appointment manually (via WhatsApp outside the system) 
  and marks it as "confirmado" in the agenda, the reminder system doesn't recognize this 
  confirmation and keeps showing the appointment in the pending reminders list.

  ## Solution
  1. Update the sync trigger to detect when appointment status changes to "confirmado"
  2. Update the reminder list function to exclude appointments with status "confirmado"
  3. Backfill existing data to mark reminders as confirmed for already confirmed appointments

  ## Changes
  - Modified `sync_reminder_status_on_appointment_change()` function to handle status = "confirmado"
  - Updated `get_appointments_eligible_for_reminders()` to filter out confirmed appointments
  - Backfilled existing reminders for appointments with status = "confirmado"
*/

-- =====================================================
-- 1. UPDATE SYNC TRIGGER FUNCTION
-- =====================================================

CREATE OR REPLACE FUNCTION sync_reminder_status_on_appointment_change()
RETURNS TRIGGER AS $$
BEGIN
  -- Scenario A: requires_confirmation changed from TRUE to FALSE (appointment was approved)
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

  -- Scenario C: appointment status changed to 'confirmado' (MANUAL CONFIRMATION)
  -- This handles when professionals confirm appointments outside the system
  IF NEW.status = 'confirmado' AND OLD.status != 'confirmado' THEN
    UPDATE reminder_notifications
    SET
      status = 'confirmed',
      confirmed_at = NOW()
    WHERE appointment_id = NEW.id
      AND status IN ('pending', 'sent');

    RETURN NEW;
  END IF;

  -- Scenario D: appointment status changed to 'cancelado'
  IF NEW.status = 'cancelado' AND OLD.status != 'cancelado' THEN
    UPDATE reminder_notifications
    SET status = 'cancelled'
    WHERE appointment_id = NEW.id
      AND status IN ('pending', 'sent', 'confirmed');

    RETURN NEW;
  END IF;

  -- Scenario E: appointment status changed to 'finalizado'
  IF NEW.status = 'finalizado' AND OLD.status != 'finalizado' THEN
    UPDATE reminder_notifications
    SET status = 'completed'
    WHERE appointment_id = NEW.id
      AND status IN ('pending', 'sent', 'confirmed', 'cancelled');

    RETURN NEW;
  END IF;

  -- Scenario F: appointment status changes FROM 'cancelado' or 'finalizado' back to another status
  -- Revert reminders to pending/confirmed based on current state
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
-- 2. UPDATE REMINDER LIST FUNCTION
-- =====================================================

CREATE OR REPLACE FUNCTION get_appointments_eligible_for_reminders(p_user_id uuid)
RETURNS TABLE (
  id uuid,
  client_name text,
  client_phone text,
  client_phone_country text,
  date date,
  start_time time,
  end_time time,
  professional_name text,
  category text,
  service_name text,
  reminder_id uuid,
  reminder_status text,
  reminder_sent_at timestamptz,
  reminder_confirmed_at timestamptz
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    a.id,
    a.client_name,
    COALESCE(c.phone, '') as client_phone,
    COALESCE(c.phone_country, a.client_phone_country, 'BR') as client_phone_country,
    a.date,
    a.start_time,
    a.end_time,
    a.professional_name,
    a.category,
    COALESCE(s.name, '') as service_name,
    rn.id as reminder_id,
    rn.status as reminder_status,
    rn.sent_at as reminder_sent_at,
    rn.confirmed_at as reminder_confirmed_at
  FROM appointments a
  LEFT JOIN services s ON s.id = a.service_id
  LEFT JOIN clients c ON c.id = a.client_id
  LEFT JOIN reminder_notifications rn ON rn.appointment_id = a.id
  WHERE a.user_id = p_user_id
    AND a.date >= CURRENT_DATE
    AND a.status NOT IN ('cancelado', 'finalizado', 'confirmado')  -- Exclude confirmed appointments
  ORDER BY a.date ASC, a.start_time ASC;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 3. BACKFILL EXISTING DATA
-- =====================================================

-- Mark reminders as confirmed for appointments that are already confirmed manually
UPDATE reminder_notifications rn
SET
  status = 'confirmed',
  confirmed_at = COALESCE(rn.confirmed_at, NOW()),
  updated_at = NOW()
FROM appointments a
WHERE rn.appointment_id = a.id
  AND a.status = 'confirmado'
  AND rn.status IN ('pending', 'sent');