/*
  # Fix staff_portal_appointments_list parameter names

  1. Changes
    - Drop existing function with p_start_date/p_end_date parameters
    - Recreate with p_start/p_end parameters to match frontend calls
    - Maintain all validation logic and security measures

  2. Notes
    - Frontend calls this function with p_start and p_end
    - Database had p_start_date and p_end_date causing schema cache mismatch
    - This fixes the "Could not find the function" error
*/

-- Drop the old function with incorrect parameter names
DROP FUNCTION IF EXISTS staff_portal_appointments_list(uuid, text, date, date);

-- Recreate with correct parameter names (p_start and p_end)
CREATE OR REPLACE FUNCTION staff_portal_appointments_list(
  p_token uuid,
  p_pin text,
  p_start date,
  p_end date
)
RETURNS TABLE(
  id uuid,
  client_name text,
  client_phone text,
  date date,
  start_time time,
  end_time time,
  category text,
  service_name text,
  service_revenue_price numeric,
  status text,
  notes text,
  client_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
  v_staff_id uuid;
  v_stored_pin text;
  v_pin_hash text;
  v_enabled boolean;
BEGIN
  -- Validate token and PIN (standardized logic)
  SELECT
    spa.user_id,
    spa.staff_id,
    spa.pin,
    spa.pin_hash,
    COALESCE(spa.is_active, spa.enabled)
  INTO
    v_user_id,
    v_staff_id,
    v_stored_pin,
    v_pin_hash,
    v_enabled
  FROM staff_portal_access spa
  WHERE (spa.token = p_token OR spa.access_token = p_token);

  -- Check if token exists and is active
  IF v_user_id IS NULL OR v_enabled = false THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  -- Validate PIN (try plain text first, then hashed)
  IF NOT (
    (v_stored_pin IS NOT NULL AND v_stored_pin = p_pin) OR
    (v_pin_hash IS NOT NULL AND v_pin_hash = crypt(p_pin, v_pin_hash))
  ) THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  -- Return appointments for this staff member
  RETURN QUERY
  SELECT
    a.id,
    a.client_name,
    c.phone as client_phone,
    a.date,
    a.start_time,
    a.end_time,
    a.category,
    srv.name as service_name,
    a.service_revenue_price,
    a.status,
    a.notes,
    a.client_id
  FROM appointments a
  LEFT JOIN clients c ON c.id = a.client_id
  LEFT JOIN services srv ON srv.id = a.service_id
  WHERE a.user_id = v_user_id
    AND a.professional_id = v_staff_id
    AND a.date >= p_start
    AND a.date <= p_end
  ORDER BY a.date, a.start_time;
END;
$$;
