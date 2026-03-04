/*
  # Fix Reminder Notification Counts - Show All Appointments

  ## Problem
  
  The function `get_reminder_notification_counts` was filtering only appointments with
  `requires_confirmation = true`, which prevented appointments that are already confirmed
  or don't require confirmation from appearing in the badge count.

  ## Solution

  1. Remove the filter `requires_confirmation = true` to show ALL appointments
  2. Fix status filter to use Portuguese values ('cancelado', 'finalizado')
  3. Align logic with `get_appointments_eligible_for_reminders` function

  ## Changes

  - Line 26: `AND a.requires_confirmation = true` → REMOVED
  - Line 27: Status filter updated to Portuguese values
*/

CREATE OR REPLACE FUNCTION get_reminder_notification_counts(p_user_id uuid)
RETURNS TABLE(pending_reminders bigint)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT COUNT(DISTINCT a.id)::bigint
  FROM appointments a
  LEFT JOIN reminder_notifications rn ON rn.appointment_id = a.id
  WHERE a.user_id = p_user_id
    AND a.status NOT IN ('cancelado', 'finalizado')
    AND a.date >= CURRENT_DATE
    AND a.date <= CURRENT_DATE + INTERVAL '7 days'
    AND (
      -- Não tem lembrete criado ainda
      rn.id IS NULL
      -- OU tem lembrete mas não está confirmado
      OR rn.status != 'confirmed'
    );
END;
$$;
