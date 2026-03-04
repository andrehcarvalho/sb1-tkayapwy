/*
  # Fix Staff Portal Appointment Functions Validation

  1. Problem
    - staff_portal_appointment_create and staff_portal_appointment_update use inconsistent validation
    - Only check access_token (not token) and only check plain text pin (not pin_hash)
    - This causes "Invalid token or PIN" error even with valid credentials

  2. Solution
    - Update validation logic to match staff_portal_validate and staff_portal_client_create
    - Check both token and access_token columns
    - Check both pin (plain text) and pin_hash (hashed)
    - Check both is_active and enabled columns

  3. Security
    - Maintains same security level as before
    - Uses same validation pattern as other staff portal functions
*/

-- =====================================================
-- 1. Fix staff_portal_appointment_create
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
  v_stored_pin text;
  v_pin_hash text;
  v_enabled boolean;
  v_new_appointment_id uuid;
BEGIN
  -- Validate token and PIN (same logic as staff_portal_validate)
  SELECT
    spa.user_id,
    spa.staff_id,
    s.nome,
    spa.pin,
    spa.pin_hash,
    COALESCE(spa.is_active, spa.enabled)
  INTO
    v_user_id,
    v_staff_id,
    v_staff_name,
    v_stored_pin,
    v_pin_hash,
    v_enabled
  FROM staff_portal_access spa
  JOIN staff s ON s.id = spa.staff_id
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

-- =====================================================
-- 2. Fix staff_portal_appointment_update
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
  v_staff_name text;
  v_stored_pin text;
  v_pin_hash text;
  v_enabled boolean;
BEGIN
  -- Validate token and PIN (same logic as staff_portal_validate)
  SELECT
    spa.user_id,
    spa.staff_id,
    s.nome,
    spa.pin,
    spa.pin_hash,
    COALESCE(spa.is_active, spa.enabled)
  INTO
    v_user_id,
    v_staff_id,
    v_staff_name,
    v_stored_pin,
    v_pin_hash,
    v_enabled
  FROM staff_portal_access spa
  JOIN staff s ON s.id = spa.staff_id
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

-- =====================================================
-- 3. Grant permissions
-- =====================================================
GRANT EXECUTE ON FUNCTION staff_portal_appointment_create(uuid, text, uuid, text, date, time, time, uuid, text, numeric, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION staff_portal_appointment_update(uuid, text, uuid, uuid, text, date, time, time, uuid, text, numeric, text) TO anon, authenticated;
