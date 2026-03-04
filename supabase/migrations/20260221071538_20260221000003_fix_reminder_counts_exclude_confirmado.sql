/*
  # Fix Reminder Notification Counts to Exclude Confirmado

  ## Problem
  The get_reminder_notification_counts function was not filtering out appointments
  with status = 'confirmado', causing the badge count to include manually confirmed
  appointments.

  ## Solution
  Add 'confirmado' to the status exclusion filter in the counts function.

  ## Changes
  - Update WHERE clause to exclude status = 'confirmado' in addition to 'cancelado' and 'finalizado'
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
    AND a.status NOT IN ('cancelado', 'finalizado', 'confirmado')  -- ADDED 'confirmado'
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