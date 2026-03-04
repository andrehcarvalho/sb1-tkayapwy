/*
  # Staff Portal - Clients Search and Appointments Management (v2)
  
  Creates functions to allow staff members to:
  1. Search for clients (name + phone)
  2. Create new appointments
  3. Update existing appointments
  4. List their appointments
  
  Security:
  - Validates staff portal access token and PIN
  - Only returns/modifies data from authenticated user's business
  - Staff can only manage their own appointments
  
  CHANGELOG v2:
  - Added DROP FUNCTION statements to avoid conflicts with existing functions
*/

-- =====================================================
-- DROP existing functions if they exist
-- =====================================================

-- Drop old versions that might have different signatures
DROP FUNCTION IF EXISTS staff_portal_appointments_list(uuid, text, date, date);
DROP FUNCTION IF EXISTS staff_portal_appointment_create(uuid, text, date, text, integer, text, text);
DROP FUNCTION IF EXISTS staff_portal_appointment_update(uuid, text, uuid, date, text, integer, text, text, text);
DROP FUNCTION IF EXISTS staff_portal_clients_search(uuid, text, text);

-- =====================================================
-- 1. Function to search clients for autocomplete
-- =====================================================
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
  -- Validate token and PIN, get user_id and staff_id
  SELECT spa.user_id, spa.staff_id
  INTO v_user_id, v_staff_id
  FROM staff_portal_access spa
  WHERE spa.access_token = p_token
    AND spa.pin = p_pin
    AND spa.is_active = true;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  -- Search clients by name (case insensitive)
  -- Return only id, name, and phone (not email for privacy)
  RETURN QUERY
  SELECT
    c.id,
    c.name,
    c.phone
  FROM clients c
  WHERE c.user_id = v_user_id
    AND c.name ILIKE '%' || p_search_term || '%'
  ORDER BY c.name
  LIMIT 10;
END;
$$;

-- =====================================================
-- 2. Function to create appointment
-- =====================================================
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
  -- Validate token and PIN, get user_id and staff_id
  SELECT spa.user_id, spa.staff_id, s.nome
  INTO v_user_id, v_staff_id, v_staff_name
  FROM staff_portal_access spa
  JOIN staff s ON s.id = spa.staff_id
  WHERE spa.access_token = p_token
    AND spa.pin = p_pin
    AND spa.is_active = true;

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
    0, -- discount_value
    0, -- cost (will be calculated later if needed)
    'pendente',
    false, -- requires_confirmation
    p_notes,
    '' -- payment_method empty for now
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

-- =====================================================
-- 3. Function to update appointment
-- =====================================================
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
  -- Validate token and PIN, get user_id and staff_id
  SELECT spa.user_id, spa.staff_id
  INTO v_user_id, v_staff_id
  FROM staff_portal_access spa
  WHERE spa.access_token = p_token
    AND spa.pin = p_pin
    AND spa.is_active = true;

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

-- =====================================================
-- 4. Function to list appointments for a staff member
-- =====================================================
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
  -- Validate token and PIN, get user_id and staff_id
  SELECT spa.user_id, spa.staff_id
  INTO v_user_id, v_staff_id
  FROM staff_portal_access spa
  WHERE spa.access_token = p_token
    AND spa.pin = p_pin
    AND spa.is_active = true;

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

-- =====================================================
-- 5. Create index for better search performance
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_clients_name_search 
ON clients USING gin (name gin_trgm_ops);

-- Enable trigram extension if not already enabled (for ILIKE performance)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- =====================================================
-- 6. Grant execute permissions (if needed)
-- =====================================================
-- Uncomment if you have specific role permissions
-- GRANT EXECUTE ON FUNCTION staff_portal_clients_search TO authenticated;
-- GRANT EXECUTE ON FUNCTION staff_portal_appointment_create TO authenticated;
-- GRANT EXECUTE ON FUNCTION staff_portal_appointment_update TO authenticated;
-- GRANT EXECUTE ON FUNCTION staff_portal_appointments_list TO authenticated;
