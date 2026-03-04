/*
  # Add Client ID Validation to Staff Portal Appointment Functions

  1. Purpose
    - Ensures all appointments created via staff portal have a valid client_id
    - Prevents creation of appointments without proper client data
    - Updates both create and update functions

  2. Changes
    - Adds NOT NULL validation for p_client_id in staff_portal_appointment_create
    - Adds NOT NULL validation for p_client_id in staff_portal_appointment_update
    - Provides clear error messages when client_id is missing

  3. Security
    - Backend validation ensures data integrity even if frontend is bypassed
    - Prevents incomplete appointment records
*/

-- Update staff_portal_appointment_create to validate client_id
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

  -- Validate client_id is provided
  IF p_client_id IS NULL THEN
    RAISE EXCEPTION 'Cliente é obrigatório. Cadastre ou selecione um cliente existente';
  END IF;

  -- Validate client exists and belongs to user
  IF NOT EXISTS (
    SELECT 1 FROM clients
    WHERE id = p_client_id AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Cliente não encontrado ou não pertence ao salão';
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
    NULL
  )
  RETURNING appointments.id INTO v_new_appointment_id;

  -- Create appointment_services entry
  INSERT INTO appointment_services (
    appointment_id,
    service_id,
    service_name,
    category,
    unit_price,
    duration_minutes,
    professional_id,
    position
  )
  SELECT
    v_new_appointment_id,
    s.id,
    s.name,
    s.category,
    s.price,
    s.duration_minutes,
    v_staff_id,
    1
  FROM services s
  WHERE s.id = p_service_id;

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

-- Update staff_portal_appointment_update to validate client_id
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
  v_staff_name text;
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

  -- Validate client_id is provided
  IF p_client_id IS NULL THEN
    RAISE EXCEPTION 'Cliente é obrigatório. Cadastre ou selecione um cliente existente';
  END IF;

  -- Validate client exists and belongs to user
  IF NOT EXISTS (
    SELECT 1 FROM clients
    WHERE id = p_client_id AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Cliente não encontrado ou não pertence ao salão';
  END IF;

  -- Check appointment exists and belongs to user
  IF NOT EXISTS (
    SELECT 1 FROM appointments
    WHERE id = p_appointment_id AND user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Appointment not found or does not belong to salon';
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
  WHERE id = p_appointment_id;

  -- Update or create appointment_services entry
  DELETE FROM appointment_services WHERE appointment_id = p_appointment_id;

  INSERT INTO appointment_services (
    appointment_id,
    service_id,
    service_name,
    category,
    unit_price,
    duration_minutes,
    professional_id,
    position
  )
  SELECT
    p_appointment_id,
    s.id,
    s.name,
    s.category,
    s.price,
    s.duration_minutes,
    v_staff_id,
    1
  FROM services s
  WHERE s.id = p_service_id;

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