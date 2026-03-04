/*
  # Create staff_portal_salon_hours Function

  1. New Functions
    - `staff_portal_salon_hours(p_token uuid)` - Returns salon hours for the staff portal
      - Takes a portal access token
      - Returns the salon_hours configuration for that salon
      - Used to dynamically adjust the schedule grid hours in the staff portal

  2. Security
    - Function uses the token to identify the salon
    - No RLS needed as function validates token internally
*/

CREATE OR REPLACE FUNCTION staff_portal_salon_hours(p_token uuid)
RETURNS TABLE (
  weekday int,
  opens_at text,
  closes_at text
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
    sh.opens_at,
    sh.closes_at
  FROM salon_hours sh
  WHERE sh.user_id = v_user_id
  ORDER BY sh.weekday;
END;
$$;
