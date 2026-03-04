/*
  # Fix staff_portal_appointment_cancel Validation

  ## Problem
  - staff_portal_appointment_cancel uses old validation logic
  - Only checks token (not access_token)
  - Only checks pin_hash (not plain pin)
  - Only checks enabled (not is_active)
  - Inconsistent with all other staff portal functions

  ## Solution
  - Update validation to match standardized pattern
  - Check both token and access_token
  - Check both pin and pin_hash
  - Check both is_active and enabled

  ## Security
  - Same security level as before
  - Staff can only cancel their own appointments
*/

DROP FUNCTION IF EXISTS staff_portal_appointment_cancel(uuid, text, uuid);

CREATE OR REPLACE FUNCTION staff_portal_appointment_cancel(
  p_token uuid,
  p_pin text,
  p_appointment_id uuid
)
RETURNS TABLE(
  id uuid,
  status text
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
    RAISE EXCEPTION 'You can only cancel your own appointments';
  END IF;

  -- Update appointment status to 'cancelado'
  UPDATE appointments
  SET
    status = 'cancelado',
    updated_at = now()
  WHERE appointments.id = p_appointment_id;

  -- Return the updated appointment
  RETURN QUERY
  SELECT
    a.id,
    a.status
  FROM appointments a
  WHERE a.id = p_appointment_id;
END;
$$;

GRANT EXECUTE ON FUNCTION staff_portal_appointment_cancel(uuid, text, uuid) TO anon, authenticated;
