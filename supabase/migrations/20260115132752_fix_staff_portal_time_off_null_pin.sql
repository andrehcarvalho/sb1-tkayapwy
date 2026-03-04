/*
  # Fix Staff Portal Time Off Functions - Handle NULL PIN

  This migration fixes the validation logic to properly handle cases where
  the PIN is NULL in the database.

  Changes:
  - Update validation to handle NULL PINs correctly
  - If PIN is NULL in database, allow access without PIN validation
  - If PIN is set in database, validate it
*/

-- Drop and recreate with correct NULL handling
DROP FUNCTION IF EXISTS staff_portal_time_off_list(uuid, text, date, date);
DROP FUNCTION IF EXISTS staff_portal_time_off_create(uuid, text, timestamptz, timestamptz, text);
DROP FUNCTION IF EXISTS staff_portal_time_off_update(uuid, text, uuid, timestamptz, timestamptz, text);
DROP FUNCTION IF EXISTS staff_portal_time_off_delete(uuid, text, uuid);

-- Function to list time off entries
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
BEGIN
  -- Validate token and PIN (handle NULL PIN)
  SELECT spa.user_id, spa.staff_id
  INTO v_user_id, v_staff_id
  FROM staff_portal_access spa
  WHERE spa.token = p_token
    AND (spa.pin IS NULL OR spa.pin = p_pin)
    AND (spa.is_active IS NULL OR spa.is_active = true);

  IF v_staff_id IS NULL THEN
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

-- Function to create a new time off entry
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
  v_new_id uuid;
BEGIN
  -- Validate token and PIN (handle NULL PIN)
  SELECT spa.user_id, spa.staff_id
  INTO v_user_id, v_staff_id
  FROM staff_portal_access spa
  WHERE spa.token = p_token
    AND (spa.pin IS NULL OR spa.pin = p_pin)
    AND (spa.is_active IS NULL OR spa.is_active = true);

  IF v_staff_id IS NULL THEN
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

-- Function to update an existing time off entry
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
  v_existing_staff_id uuid;
BEGIN
  -- Validate token and PIN (handle NULL PIN)
  SELECT spa.user_id, spa.staff_id
  INTO v_user_id, v_staff_id
  FROM staff_portal_access spa
  WHERE spa.token = p_token
    AND (spa.pin IS NULL OR spa.pin = p_pin)
    AND (spa.is_active IS NULL OR spa.is_active = true);

  IF v_staff_id IS NULL THEN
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

-- Function to delete a time off entry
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
  v_existing_staff_id uuid;
BEGIN
  -- Validate token and PIN (handle NULL PIN)
  SELECT spa.user_id, spa.staff_id
  INTO v_user_id, v_staff_id
  FROM staff_portal_access spa
  WHERE spa.token = p_token
    AND (spa.pin IS NULL OR spa.pin = p_pin)
    AND (spa.is_active IS NULL OR spa.is_active = true);

  IF v_staff_id IS NULL THEN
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