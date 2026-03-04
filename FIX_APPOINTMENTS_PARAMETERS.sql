-- =====================================================
-- FIX: Staff Portal Appointments Function Parameters
-- =====================================================
-- Problem: Frontend sends p_start/p_end but function expects p_start_date/p_end_date
-- Solution: Update function to use p_start/p_end parameter names

-- Drop the old function
DROP FUNCTION IF EXISTS staff_portal_appointments_list(uuid, text, date, date);

-- Recreate with correct parameter names (p_start and p_end)
CREATE FUNCTION staff_portal_appointments_list(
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
BEGIN
  SELECT spa.user_id, spa.staff_id
  INTO v_user_id, v_staff_id
  FROM staff_portal_access spa
  WHERE spa.access_token = p_token
    AND spa.pin = p_pin
    AND spa.is_active = true;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  RETURN QUERY
  SELECT
    a.id,
    a.client_name,
    c.phone as client_phone,
    a.date,
    a.start_time,
    a.end_time,
    a.category,
    s.name as service_name,
    a.service_revenue_price,
    a.status,
    a.notes,
    a.client_id
  FROM appointments a
  LEFT JOIN clients c ON c.id = a.client_id
  LEFT JOIN services s ON s.id = a.service_id
  WHERE a.user_id = v_user_id
    AND a.professional_id = v_staff_id
    AND a.date >= p_start
    AND a.date <= p_end
  ORDER BY a.date, a.start_time;
END;
$$;

-- Verify the function was created
SELECT
  routine_name,
  string_agg(parameter_name || ' ' || p.data_type, ', ' ORDER BY ordinal_position) as parameters
FROM information_schema.routines r
LEFT JOIN information_schema.parameters p
  ON r.specific_name = p.specific_name
WHERE r.routine_schema = 'public'
  AND r.routine_name = 'staff_portal_appointments_list'
GROUP BY routine_name;
