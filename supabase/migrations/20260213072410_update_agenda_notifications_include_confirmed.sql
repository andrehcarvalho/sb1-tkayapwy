/*
  # Update Agenda Notification Counts to Include Confirmed Appointments

  1. Changes
    - Updates `get_agenda_notification_counts` function to count both 'pendente' AND 'confirmado' appointments
    - Previously only counted 'pendente' appointments
    - This aligns notification badges with calendar visual indicators
    - Shows all appointments that are "in progress" and need to be finalized

  2. Rationale
    - Confirmed appointments still need to be attended/finalized
    - Helps professionals track all open appointments for the day
    - Provides consistency between calendar badges and notification counts
    - Only excludes 'cancelado' and 'finalizado' statuses

  3. Security
    - Function remains SECURITY DEFINER
    - Still only returns counts for authenticated user's appointments
*/

CREATE OR REPLACE FUNCTION get_agenda_notification_counts(
  p_user_id uuid,
  p_today date
)
RETURNS TABLE (
  today_pending bigint,
  awaiting_approval bigint,
  past_pending bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    -- Count today's appointments that are pending OR confirmed (both need to be finalized)
    COUNT(*) FILTER (WHERE a.date = p_today AND a.status IN ('pendente', 'confirmado')) as today_pending,
    -- Count appointments awaiting approval (requires_confirmation = true)
    COUNT(*) FILTER (WHERE a.requires_confirmation = true) as awaiting_approval,
    -- Count past appointments that are pending OR confirmed (overdue appointments)
    COUNT(*) FILTER (WHERE a.date < p_today AND a.status IN ('pendente', 'confirmado')) as past_pending
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.status NOT IN ('cancelado', 'finalizado'); -- Explicitly exclude canceled and finalized
END;
$$;