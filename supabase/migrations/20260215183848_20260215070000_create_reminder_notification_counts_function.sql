/*
  # Create Reminder Notification Counts Function

  1. New Function
    - `get_reminder_notification_counts(p_user_id uuid)` returns bigint
    - Counts appointments in the next 7 days that need reminder action
    - Filters appointments where requires_confirmation = true
    - Includes appointments without reminders OR with non-confirmed reminder status

  2. Security
    - Uses SECURITY DEFINER for controlled access
    - Filters by user_id to ensure data isolation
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
    AND a.requires_confirmation = true
    AND a.status NOT IN ('cancelled', 'no_show')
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