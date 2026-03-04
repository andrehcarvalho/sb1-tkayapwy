/*
  # Create staff_portal_update_pin Function

  ## Purpose
  Allows owners to update the portal access PIN for their staff members.

  ## Changes
  - Creates function to update PIN for staff portal access
  - Validates PIN format (6 digits)
  - Uses bcrypt hashing for security
  - Verifies user permissions

  ## Security
  - Only owner can update staff portal PIN
  - PIN must be exactly 6 numeric digits
  - PINs are stored as bcrypt hashes
  - SECURITY DEFINER with strict validations
*/

DROP FUNCTION IF EXISTS public.staff_portal_update_pin(uuid, text);

CREATE OR REPLACE FUNCTION public.staff_portal_update_pin(
  p_staff_id uuid,
  p_new_pin text
)
RETURNS TABLE(success boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_existing_access_id uuid;
BEGIN
  -- ====================================================
  -- VALIDATION 1: Verify PIN format
  -- ====================================================
  IF p_new_pin IS NULL OR LENGTH(p_new_pin) != 6 OR p_new_pin !~ '^\d{6}$' THEN
    RAISE EXCEPTION 'Invalid PIN. Must contain exactly 6 numeric digits.';
  END IF;

  -- ====================================================
  -- VALIDATION 2: Verify staff exists and get user_id
  -- ====================================================
  SELECT s.user_id INTO v_user_id
  FROM staff s
  WHERE s.id = p_staff_id;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Staff member not found.';
  END IF;

  -- ====================================================
  -- VALIDATION 3: Verify permissions
  -- ====================================================
  IF v_user_id != auth.uid() THEN
    RAISE EXCEPTION 'Access denied. You do not have permission to change this staff member''s PIN.';
  END IF;

  -- ====================================================
  -- VALIDATION 4: Verify portal access exists
  -- ====================================================
  SELECT id INTO v_existing_access_id
  FROM staff_portal_access
  WHERE staff_id = p_staff_id;

  IF v_existing_access_id IS NULL THEN
    RAISE EXCEPTION 'Portal access not configured for this staff member. Generate the portal link first.';
  END IF;

  -- ====================================================
  -- UPDATE: Update pin_hash and updated_at
  -- ====================================================
  UPDATE staff_portal_access
  SET
    pin_hash = crypt(p_new_pin, gen_salt('bf')),
    updated_at = now()
  WHERE staff_id = p_staff_id
    AND EXISTS (
      SELECT 1 FROM staff
      WHERE staff.id = p_staff_id
      AND staff.user_id = auth.uid()
    );

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Failed to update PIN. Please verify your permissions.';
  END IF;

  -- ====================================================
  -- RETURN: Success
  -- ====================================================
  RETURN QUERY SELECT true;

EXCEPTION
  WHEN OTHERS THEN
    RAISE;
END;
$$;

-- ====================================================
-- PERMISSIONS
-- ====================================================

GRANT EXECUTE ON FUNCTION public.staff_portal_update_pin(uuid, text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.staff_portal_update_pin(uuid, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.staff_portal_update_pin(uuid, text) FROM public;

-- ====================================================
-- DOCUMENTATION
-- ====================================================

COMMENT ON FUNCTION public.staff_portal_update_pin IS
  'Updates the portal access PIN for a staff member. ' ||
  'Validates permissions, PIN format (6 digits), and updates pin_hash using bcrypt. ' ||
  'SECURITY DEFINER with strict validations.';
