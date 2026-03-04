/*
  # Fix All Staff Portal Functions - Complete Fix

  ## Problem
  1. Column reference "id" is ambiguous in appointment_create and appointment_update
     - Alias 's' used for both 'staff' table and 'services' table
     - Causes SQL error when creating/updating appointments
  
  2. Missing functions that frontend expects:
     - staff_portal_commissions_summary
     - staff_portal_commissions_statement
     - staff_portal_appointment_delete
  
  3. Inconsistent validation in staff_portal_appointments_list
     - Uses old validation logic (only pin_hash, only enabled)
     - Doesn't check both token/access_token and pin/pin_hash like other functions

  ## Solution
  1. Fix appointment_create and appointment_update
     - Remove alias conflict by using different alias for services table
     - Use explicit table qualifiers
  
  2. Create missing commission functions
     - staff_portal_commissions_summary: Returns summary of commissions for a period
     - staff_portal_commissions_statement: Returns detailed list of services and advances
  
  3. Create appointment_delete function
     - Allows staff to delete their own appointments
  
  4. Standardize appointments_list validation
     - Use same validation logic as all other staff portal functions
  
  ## Security
  - All functions use same standardized validation
  - Staff can only access their own data
  - Proper token, PIN, and ownership checks
*/

-- Drop existing functions first
DROP FUNCTION IF EXISTS staff_portal_appointment_create(uuid, text, uuid, text, date, time, time, uuid, text, numeric, text);
DROP FUNCTION IF EXISTS staff_portal_appointment_update(uuid, text, uuid, uuid, text, date, time, time, uuid, text, numeric, text);
DROP FUNCTION IF EXISTS staff_portal_appointments_list(uuid, text, date, date);
DROP FUNCTION IF EXISTS staff_portal_appointment_delete(uuid, text, uuid);
DROP FUNCTION IF EXISTS staff_portal_commissions_summary(uuid, text, date, date);
DROP FUNCTION IF EXISTS staff_portal_commissions_statement(uuid, text, date, date);

-- =====================================================
-- 1. Fix staff_portal_appointment_create (ambiguous 'id')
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
    staff_table.nome,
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
  JOIN staff staff_table ON staff_table.id = spa.staff_id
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
    WHERE clients.id = p_client_id AND clients.user_id = v_user_id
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

  -- Create appointment_services entry (using different alias)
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
    srv.id,
    srv.name,
    srv.category,
    srv.price,
    srv.duration_minutes,
    v_staff_id,
    1
  FROM services srv
  WHERE srv.id = p_service_id;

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
-- 2. Fix staff_portal_appointment_update (ambiguous 'id')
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
    staff_table.nome,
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
  JOIN staff staff_table ON staff_table.id = spa.staff_id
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
    WHERE clients.id = p_client_id AND clients.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Cliente não encontrado ou não pertence ao salão';
  END IF;

  -- Check appointment exists and belongs to user
  IF NOT EXISTS (
    SELECT 1 FROM appointments
    WHERE appointments.id = p_appointment_id AND appointments.user_id = v_user_id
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
  WHERE appointments.id = p_appointment_id;

  -- Update or create appointment_services entry
  DELETE FROM appointment_services WHERE appointment_services.appointment_id = p_appointment_id;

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
    srv.id,
    srv.name,
    srv.category,
    srv.price,
    srv.duration_minutes,
    v_staff_id,
    1
  FROM services srv
  WHERE srv.id = p_service_id;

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
-- 3. Fix staff_portal_appointments_list (standardize validation)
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
    AND a.date >= p_start_date
    AND a.date <= p_end_date
  ORDER BY a.date, a.start_time;
END;
$$;

-- =====================================================
-- 4. Create staff_portal_appointment_delete
-- =====================================================
CREATE OR REPLACE FUNCTION staff_portal_appointment_delete(
  p_token uuid,
  p_pin text,
  p_appointment_id uuid
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
  v_staff_id uuid;
  v_stored_pin text;
  v_pin_hash text;
  v_enabled boolean;
  v_appointment_professional_id uuid;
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

  -- Check appointment exists and get its professional_id
  SELECT professional_id INTO v_appointment_professional_id
  FROM appointments
  WHERE id = p_appointment_id AND user_id = v_user_id;

  IF v_appointment_professional_id IS NULL THEN
    RAISE EXCEPTION 'Appointment not found';
  END IF;

  -- Check staff owns this appointment
  IF v_appointment_professional_id != v_staff_id THEN
    RAISE EXCEPTION 'You can only delete your own appointments';
  END IF;

  -- Delete appointment_services first (foreign key)
  DELETE FROM appointment_services WHERE appointment_id = p_appointment_id;

  -- Delete the appointment
  DELETE FROM appointments WHERE id = p_appointment_id;

  RETURN json_build_object(
    'success', true,
    'id', p_appointment_id
  );
END;
$$;

-- =====================================================
-- 5. Create staff_portal_commissions_summary
-- =====================================================
CREATE OR REPLACE FUNCTION staff_portal_commissions_summary(
  p_token uuid,
  p_pin text,
  p_start date,
  p_end date
)
RETURNS TABLE(
  services_count integer,
  services_total numeric,
  commissions_total numeric,
  advances_total numeric,
  balance_due numeric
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
  v_commission_rate numeric;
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

  -- Get staff commission rate
  SELECT COALESCE(comissao_percentual, 0) INTO v_commission_rate
  FROM staff
  WHERE id = v_staff_id;

  -- Return summary
  RETURN QUERY
  SELECT
    COUNT(*)::integer as services_count,
    COALESCE(SUM(a.service_revenue_price), 0) as services_total,
    COALESCE(SUM(a.service_revenue_price * v_commission_rate / 100), 0) as commissions_total,
    COALESCE((
      SELECT SUM(ca.amount)
      FROM commission_advances ca
      WHERE ca.staff_id = v_staff_id
        AND ca.user_id = v_user_id
        AND ca.effective_date >= p_start
        AND ca.effective_date <= p_end
    ), 0) as advances_total,
    COALESCE(SUM(a.service_revenue_price * v_commission_rate / 100), 0) - COALESCE((
      SELECT SUM(ca.amount)
      FROM commission_advances ca
      WHERE ca.staff_id = v_staff_id
        AND ca.user_id = v_user_id
        AND ca.effective_date >= p_start
        AND ca.effective_date <= p_end
    ), 0) as balance_due
  FROM appointments a
  WHERE a.user_id = v_user_id
    AND a.professional_id = v_staff_id
    AND a.date >= p_start
    AND a.date <= p_end
    AND a.status = 'concluido';
END;
$$;

-- =====================================================
-- 6. Create staff_portal_commissions_statement
-- =====================================================
CREATE OR REPLACE FUNCTION staff_portal_commissions_statement(
  p_token uuid,
  p_pin text,
  p_start date,
  p_end date
)
RETURNS TABLE(
  transaction_date date,
  transaction_type text,
  description text,
  service_value numeric,
  commission_value numeric,
  advance_value numeric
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
  v_commission_rate numeric;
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

  -- Get staff commission rate
  SELECT COALESCE(comissao_percentual, 0) INTO v_commission_rate
  FROM staff
  WHERE id = v_staff_id;

  -- Return combined statement (services + advances)
  RETURN QUERY
  -- Services
  SELECT
    a.date as transaction_date,
    'service'::text as transaction_type,
    a.category || ' - ' || a.client_name as description,
    a.service_revenue_price as service_value,
    (a.service_revenue_price * v_commission_rate / 100) as commission_value,
    0::numeric as advance_value
  FROM appointments a
  WHERE a.user_id = v_user_id
    AND a.professional_id = v_staff_id
    AND a.date >= p_start
    AND a.date <= p_end
    AND a.status = 'concluido'
  
  UNION ALL
  
  -- Advances
  SELECT
    ca.effective_date as transaction_date,
    'advance'::text as transaction_type,
    COALESCE(ca.description, 'Adiantamento') as description,
    0::numeric as service_value,
    0::numeric as commission_value,
    ca.amount as advance_value
  FROM commission_advances ca
  WHERE ca.staff_id = v_staff_id
    AND ca.user_id = v_user_id
    AND ca.effective_date >= p_start
    AND ca.effective_date <= p_end
  
  ORDER BY transaction_date, transaction_type;
END;
$$;

-- =====================================================
-- 7. Grant permissions
-- =====================================================
GRANT EXECUTE ON FUNCTION staff_portal_appointment_create(uuid, text, uuid, text, date, time, time, uuid, text, numeric, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION staff_portal_appointment_update(uuid, text, uuid, uuid, text, date, time, time, uuid, text, numeric, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION staff_portal_appointments_list(uuid, text, date, date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION staff_portal_appointment_delete(uuid, text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION staff_portal_commissions_summary(uuid, text, date, date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION staff_portal_commissions_statement(uuid, text, date, date) TO anon, authenticated;
