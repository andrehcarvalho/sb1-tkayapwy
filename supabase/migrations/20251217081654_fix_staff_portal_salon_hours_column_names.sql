/*
  # Fix staff_portal_salon_hours Function Column Names

  1. Changes
    - Update function to use correct column names: open_time and close_time
    - Previously used incorrect names: opens_at and closes_at
*/

DROP FUNCTION IF EXISTS staff_portal_salon_hours(uuid);

CREATE OR REPLACE FUNCTION staff_portal_salon_hours(p_token uuid)
RETURNS TABLE (
  weekday int,
  open_time text,
  close_time text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  -- Get user_id from the portal access token
  SELECT user_id INTO v_user_id
  FROM staff_portal_access
  WHERE token = p_token
  LIMIT 1;

  -- If token is invalid, return empty result
  IF v_user_id IS NULL THEN
    RETURN;
  END IF;

  -- Return salon hours for this user
  RETURN QUERY
  SELECT
    sh.weekday,
    sh.open_time::text,
    sh.close_time::text
  FROM salon_hours sh
  WHERE sh.user_id = v_user_id
  ORDER BY sh.weekday;
END;
$$;
