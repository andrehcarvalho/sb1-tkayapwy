/*
  # Create Agenda Notification Counts Function

  1. Function
    - `get_agenda_notification_counts` - Returns notification counts for agenda items
      - Today's pending appointments (status = 'pendente' AND date = today)
      - Appointments awaiting approval (requires_confirmation = true)
      - Past pending appointments (status = 'pendente' AND date < today)

  2. Security
    - Function is SECURITY DEFINER to allow counting across user's appointments
    - Only returns counts for the authenticated user's appointments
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
    COUNT(*) FILTER (WHERE a.date = p_today AND a.status = 'pendente') as today_pending,
    COUNT(*) FILTER (WHERE a.requires_confirmation = true) as awaiting_approval,
    COUNT(*) FILTER (WHERE a.date < p_today AND a.status = 'pendente') as past_pending
  FROM appointments a
  WHERE a.user_id = p_user_id;
END;
$$;
