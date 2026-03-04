/*
  # Fix Staff Portal Functions - Correct Column Names

  This migration fixes all staff portal functions to use the correct column names
  from the staff_portal_access table.

  ## Problem
  Previous migrations created functions using incorrect column names:
  - Used 'access_token' instead of 'token'
  - Used 'is_active' instead of 'enabled'
  - Used 'pin' instead of 'pin_hash' with proper bcrypt validation

  ## Actual Table Schema (from initial_schema.sql)
  - token (uuid) - the access token
  - enabled (boolean) - whether access is enabled
  - pin_hash (text) - bcrypt hash of the PIN
  - portal_token (uuid) - portal token

  ## Functions Fixed
  1. staff_portal_services_list
  2. staff_portal_clients_search
  3. staff_portal_appointment_create
  4. staff_portal_appointment_update
  5. staff_portal_appointments_list

  ## Security
  All functions validate:
  - Token exists and matches
  - PIN is correct using bcrypt comparison
  - Access is enabled
  - User owns the requested data
*/

-- =====================================================
-- 1. Fix staff_portal_services_list
-- =====================================================
DROP FUNCTION IF EXISTS staff_portal_services_list(uuid, text);

CREATE OR REPLACE FUNCTION staff_portal_services_list(
  p_token uuid,
  p_pin text
)
RETURNS TABLE(
  id uuid,
  name text,
  category text,
  price numeric,
  duration_minutes integer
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

  -- Return services for this user
  RETURN QUERY
  SELECT
    s.id,
    s.name,
    s.category,
    s.price,
    s.duration_minutes
  FROM services s
  WHERE s.user_id = v_user_id
  ORDER BY s.category, s.name;
END;
$$;

GRANT EXECUTE ON FUNCTION staff_portal_services_list(uuid, text) TO public;

-- =====================================================
-- 2. Fix staff_portal_clients_search
-- =====================================================
DROP FUNCTION IF EXISTS staff_portal_clients_search(uuid, text, text);

CREATE OR REPLACE FUNCTION staff_portal_clients_search(
  p_token uuid,
  p_pin text,
  p_search_term text
)
RETURNS TABLE(
  id uuid,
  name text,
  phone text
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

  -- Search clients by name or phone
  RETURN QUERY
  SELECT
    c.id,
    c.name,
    c.phone
  FROM clients c
  WHERE c.user_id = v_user_id
    AND (
      c.name ILIKE '%' || p_search_term || '%'
      OR c.phone ILIKE '%' || p_search_term || '%'
    )
  ORDER BY c.name
  LIMIT 20;
END;
$$;

GRANT EXECUTE ON FUNCTION staff_portal_clients_search(uuid, text, text) TO public;

-- =====================================================
-- 3. Fix staff_portal_appointment_create
-- =====================================================
DROP FUNCTION IF EXISTS staff_portal_appointment_create(uuid, text, uuid, text, date, time, time, uuid, text, numeric, text);

CREATE OR REPLACE FUNCTION staff_portal_appointment_create(
  p_token uuid,
  p_pin text,
  p_client_id uuid,
  p_client_name text,
  p_date date,
  p_start_time time,
  p_end_time time,
  p_service_id uuid,
  p_category text,
  p_service_revenue_price numeric,
  p_notes text
)
RETURNS TABLE(
  id uuid,
  client_name text,
  date date,
  start_time time,
  end_time time,
  category text,
  service_revenue_price numeric,
  status text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
  v_staff_id uuid;
  v_staff_name text;
  v_new_appointment_id uuid;
BEGIN
  -- Validate token and PIN using correct column names
  SELECT spa.user_id, spa.staff_id, s.nome
  INTO v_user_id, v_staff_id, v_staff_name
  FROM staff_portal_access spa
  JOIN staff s ON s.id = spa.staff_id
  WHERE spa.token = p_token
    AND crypt(p_pin, spa.pin_hash) = spa.pin_hash
    AND spa.enabled = true;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  -- Insert appointment
  INSERT INTO appointments (
    user_id,
    client_id,
    client_name,
    date,
    start_time,
    end_time,
    professional_id,
    professional_name,
    service_id,
    category,
    service_revenue_price,
    discount_value,
    cost,
    status,
    requires_confirmation,
    notes,
    payment_method
  )
  VALUES (
    v_user_id,
    p_client_id,
    p_client_name,
    p_date,
    p_start_time,
    p_end_time,
    v_staff_id,
    v_staff_name,
    p_service_id,
    p_category,
    p_service_revenue_price,
    0,
    0,
    'pendente',
    false,
    p_notes,
    ''
  )
  RETURNING appointments.id INTO v_new_appointment_id;

  -- Return the created appointment
  RETURN QUERY
  SELECT
    a.id,
    a.client_name,
    a.date,
    a.start_time,
    a.end_time,
    a.category,
    a.service_revenue_price,
    a.status
  FROM appointments a
  WHERE a.id = v_new_appointment_id;
END;
$$;

GRANT EXECUTE ON FUNCTION staff_portal_appointment_create(uuid, text, uuid, text, date, time, time, uuid, text, numeric, text) TO public;

-- =====================================================
-- 4. Fix staff_portal_appointment_update
-- =====================================================
DROP FUNCTION IF EXISTS staff_portal_appointment_update(uuid, text, uuid, uuid, text, date, time, time, uuid, text, numeric, text);

CREATE OR REPLACE FUNCTION staff_portal_appointment_update(
  p_token uuid,
  p_pin text,
  p_appointment_id uuid,
  p_client_id uuid,
  p_client_name text,
  p_date date,
  p_start_time time,
  p_end_time time,
  p_service_id uuid,
  p_category text,
  p_service_revenue_price numeric,
  p_notes text
)
RETURNS TABLE(
  id uuid,
  client_name text,
  date date,
  start_time time,
  end_time time,
  category text,
  service_revenue_price numeric,
  status text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
  v_staff_id uuid;
  v_appointment_professional_id uuid;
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

  -- Check that appointment belongs to this staff member
  SELECT professional_id
  INTO v_appointment_professional_id
  FROM appointments
  WHERE appointments.id = p_appointment_id
    AND appointments.user_id = v_user_id;

  IF v_appointment_professional_id IS NULL THEN
    RAISE EXCEPTION 'Appointment not found';
  END IF;

  IF v_appointment_professional_id != v_staff_id THEN
    RAISE EXCEPTION 'You can only edit your own appointments';
  END IF;

  -- Update appointment
  UPDATE appointments
  SET
    client_id = p_client_id,
    client_name = p_client_name,
    date = p_date,
    start_time = p_start_time,
    end_time = p_end_time,
    service_id = p_service_id,
    category = p_category,
    service_revenue_price = p_service_revenue_price,
    notes = p_notes,
    updated_at = now()
  WHERE appointments.id = p_appointment_id;

  -- Return the updated appointment
  RETURN QUERY
  SELECT
    a.id,
    a.client_name,
    a.date,
    a.start_time,
    a.end_time,
    a.category,
    a.service_revenue_price,
    a.status
  FROM appointments a
  WHERE a.id = p_appointment_id;
END;
$$;

GRANT EXECUTE ON FUNCTION staff_portal_appointment_update(uuid, text, uuid, uuid, text, date, time, time, uuid, text, numeric, text) TO public;

-- =====================================================
-- 5. Fix staff_portal_appointments_list
-- =====================================================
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
    AND a.date >= p_start_date
    AND a.date <= p_end_date
  ORDER BY a.date, a.start_time;
END;
$$;

GRANT EXECUTE ON FUNCTION staff_portal_appointments_list(uuid, text, date, date) TO public;

-- =====================================================
-- Notify PostgREST to reload schema
-- =====================================================
NOTIFY pgrst, 'reload schema';
