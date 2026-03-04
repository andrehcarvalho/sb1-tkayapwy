/*
  # Fix All Staff Portal Functions Validation

  1. Problem
    - Multiple staff portal functions use inconsistent validation logic
    - Some only check access_token, some only check token
    - Some only check plain pin, some only check pin_hash
    - This causes "Invalid token or PIN" errors with valid credentials

  2. Solution
    - Standardize ALL staff portal functions to use same validation logic
    - Check both token and access_token columns
    - Check both pin (plain text) and pin_hash (hashed)
    - Check both is_active and enabled columns

  3. Functions Fixed
    - staff_portal_services_list
    - staff_portal_clients_search
    - staff_portal_time_off_list
    - staff_portal_time_off_create
    - staff_portal_time_off_update
    - staff_portal_time_off_delete
*/

-- Drop functions first
DROP FUNCTION IF EXISTS staff_portal_services_list(uuid, text);
DROP FUNCTION IF EXISTS staff_portal_clients_search(uuid, text, text);
DROP FUNCTION IF EXISTS staff_portal_time_off_list(uuid, text, date, date);
DROP FUNCTION IF EXISTS staff_portal_time_off_create(uuid, text, timestamptz, timestamptz, text);
DROP FUNCTION IF EXISTS staff_portal_time_off_update(uuid, text, uuid, timestamptz, timestamptz, text);
DROP FUNCTION IF EXISTS staff_portal_time_off_delete(uuid, text, uuid);

-- =====================================================
-- 1. Fix staff_portal_services_list
-- =====================================================
CREATE OR REPLACE FUNCTION staff_portal_services_list(
  p_token uuid,
  p_pin text
)
RETURNS TABLE(
  id uuid,
  name text,
  category text,
  duration_minutes integer,
  price numeric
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

  -- Return ALL active services for this business
  RETURN QUERY
  SELECT
    s.id,
    s.name,
    s.category,
    s.duration_minutes,
    s.price
  FROM services s
  WHERE s.user_id = v_user_id
  ORDER BY s.category, s.name;
END;
$$;

-- =====================================================
-- 2. Fix staff_portal_clients_search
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

-- =====================================================
-- 3. Fix staff_portal_time_off_list
-- =====================================================
CREATE OR REPLACE FUNCTION staff_portal_time_off_list(
  p_token uuid,
  p_pin text,
  p_start_date date DEFAULT NULL,
  p_end_date date DEFAULT NULL
)
RETURNS TABLE(
  id uuid,
  staff_id uuid,
  starts_at timestamptz,
  ends_at timestamptz,
  reason text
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

  -- Return time off entries for the authenticated staff
  RETURN QUERY
  SELECT 
    sto.id,
    sto.staff_id,
    sto.starts_at,
    sto.ends_at,
    sto.reason
  FROM staff_time_off sto
  WHERE sto.staff_id = v_staff_id
    AND sto.user_id = v_user_id
    AND (p_start_date IS NULL OR sto.starts_at::date >= p_start_date)
    AND (p_end_date IS NULL OR sto.ends_at::date <= p_end_date)
  ORDER BY sto.starts_at ASC;
END;
$$;

-- =====================================================
-- 4. Fix staff_portal_time_off_create
-- =====================================================
CREATE OR REPLACE FUNCTION staff_portal_time_off_create(
  p_token uuid,
  p_pin text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_reason text DEFAULT NULL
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
  v_new_id uuid;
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

  -- Validate that end time is after start time
  IF p_ends_at <= p_starts_at THEN
    RAISE EXCEPTION 'End time must be after start time';
  END IF;

  -- Create the time off entry
  INSERT INTO staff_time_off (
    user_id,
    staff_id,
    starts_at,
    ends_at,
    reason
  )
  VALUES (
    v_user_id,
    v_staff_id,
    p_starts_at,
    p_ends_at,
    p_reason
  )
  RETURNING id INTO v_new_id;

  RETURN json_build_object(
    'success', true,
    'id', v_new_id
  );
END;
$$;

-- =====================================================
-- 5. Fix staff_portal_time_off_update
-- =====================================================
CREATE OR REPLACE FUNCTION staff_portal_time_off_update(
  p_token uuid,
  p_pin text,
  p_time_off_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_reason text DEFAULT NULL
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
  v_existing_staff_id uuid;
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

  -- Validate that end time is after start time
  IF p_ends_at <= p_starts_at THEN
    RAISE EXCEPTION 'End time must be after start time';
  END IF;

  -- Check that the time off entry exists and belongs to this staff member
  SELECT staff_id INTO v_existing_staff_id
  FROM staff_time_off
  WHERE id = p_time_off_id
    AND user_id = v_user_id;

  IF v_existing_staff_id IS NULL THEN
    RAISE EXCEPTION 'Time off entry not found';
  END IF;

  IF v_existing_staff_id != v_staff_id THEN
    RAISE EXCEPTION 'Not authorized to update this time off entry';
  END IF;

  -- Update the time off entry
  UPDATE staff_time_off
  SET 
    starts_at = p_starts_at,
    ends_at = p_ends_at,
    reason = p_reason,
    updated_at = now()
  WHERE id = p_time_off_id;

  RETURN json_build_object(
    'success', true,
    'id', p_time_off_id
  );
END;
$$;

-- =====================================================
-- 6. Fix staff_portal_time_off_delete
-- =====================================================
CREATE OR REPLACE FUNCTION staff_portal_time_off_delete(
  p_token uuid,
  p_pin text,
  p_time_off_id uuid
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
  v_existing_staff_id uuid;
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

  -- Check that the time off entry exists and belongs to this staff member
  SELECT staff_id INTO v_existing_staff_id
  FROM staff_time_off
  WHERE id = p_time_off_id
    AND user_id = v_user_id;

  IF v_existing_staff_id IS NULL THEN
    RAISE EXCEPTION 'Time off entry not found';
  END IF;

  IF v_existing_staff_id != v_staff_id THEN
    RAISE EXCEPTION 'Not authorized to delete this time off entry';
  END IF;

  -- Delete the time off entry
  DELETE FROM staff_time_off
  WHERE id = p_time_off_id;

  RETURN json_build_object(
    'success', true,
    'id', p_time_off_id
  );
END;
$$;

-- =====================================================
-- 7. Grant permissions
-- =====================================================
GRANT EXECUTE ON FUNCTION staff_portal_services_list(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION staff_portal_clients_search(uuid, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION staff_portal_time_off_list(uuid, text, date, date) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION staff_portal_time_off_create(uuid, text, timestamptz, timestamptz, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION staff_portal_time_off_update(uuid, text, uuid, timestamptz, timestamptz, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION staff_portal_time_off_delete(uuid, text, uuid) TO anon, authenticated;
