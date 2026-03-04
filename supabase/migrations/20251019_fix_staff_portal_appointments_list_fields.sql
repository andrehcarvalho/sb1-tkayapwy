/*
  # Fix staff_portal_appointments_list to return all required fields

  1. Changes
    - Add service_id to the return fields
    - Add professional_name to the return fields
    - Add requires_confirmation to the return fields
    - Ensure all fields match TypeScript interface PortalAppointment

  2. Security
    - Maintains existing SECURITY DEFINER
    - No changes to authentication/authorization logic
*/

DROP FUNCTION IF EXISTS staff_portal_appointments_list(uuid, text, date, date);

CREATE OR REPLACE FUNCTION staff_portal_appointments_list(
  p_token uuid,
  p_pin text,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE(
  id uuid,
  client_name text,
  client_phone text,
  client_id uuid,
  date date,
  start_time time,
  end_time time,
  professional_name text,
  status text,
  requires_confirmation boolean,
  service_id uuid,
  service_name text,
  category text,
  service_revenue_price numeric,
  notes text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
  v_staff_id uuid;
BEGIN
  -- Validate token and PIN using correct column names
  SELECT spa.user_id, spa.staff_id
  INTO v_user_id, v_staff_id
  FROM staff_portal_access spa
  WHERE spa.token = p_token
    AND crypt(p_pin, spa.pin_hash) = spa.pin_hash
    AND spa.enabled = true;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  -- Return appointments for this staff member with all required fields
  RETURN QUERY
  SELECT
    a.id,
    a.client_name,
    c.phone as client_phone,
    a.client_id,
    a.date,
    a.start_time,
    a.end_time,
    a.professional_name,
    a.status,
    a.requires_confirmation,
    a.service_id,
    s.name as service_name,
    a.category,
    a.service_revenue_price,
    a.notes
  FROM appointments a
  LEFT JOIN clients c ON c.id = a.client_id
  LEFT JOIN services s ON s.id = a.service_id
  WHERE a.user_id = v_user_id
    AND a.professional_id = v_staff_id
    AND a.date >= p_start_date
    AND a.date <= p_end_date
  ORDER BY a.date, a.start_time;
END;
$$;

GRANT EXECUTE ON FUNCTION staff_portal_appointments_list(uuid, text, date, date) TO public;
