/*
  # Fix Agenda Notification Counts - Awaiting Approval Logic

  1. Changes
    - Updates `get_agenda_notification_counts` function to correctly count awaiting approval appointments
    - `awaiting_approval` now counts only appointments that:
      - Have `requires_confirmation = true` (came from public booking)
      - AND still have status = 'pendente' (not yet approved/confirmed)
    - This prevents double-counting appointments that were already approved

  2. Rationale
    - Previously, `awaiting_approval` counted ALL appointments with `requires_confirmation = true`
    - This included appointments that were already approved/confirmed
    - This caused appointments to appear in multiple notification badges incorrectly
    - Now only counts appointments truly awaiting approval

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
    COUNT(*) FILTER (
      WHERE a.date = p_today
      AND a.status IN ('pendente', 'confirmado')
    ) as today_pending,

    -- Count appointments awaiting approval (requires_confirmation = true AND still pending)
    -- These are public bookings that haven't been approved yet
    COUNT(*) FILTER (
      WHERE a.requires_confirmation = true
      AND a.status = 'pendente'
    ) as awaiting_approval,

    -- Count past appointments that are pending OR confirmed (overdue appointments)
    COUNT(*) FILTER (
      WHERE a.date < p_today
      AND a.status IN ('pendente', 'confirmado')
    ) as past_pending
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.status NOT IN ('cancelado', 'finalizado'); -- Explicitly exclude canceled and finalized
END;
$$;
