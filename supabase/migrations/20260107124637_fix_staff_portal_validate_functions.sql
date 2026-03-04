/*
  # Fix Staff Portal Validate Functions

  1. New Functions
    - `staff_portal_validate`: Validates token and PIN, returns staff info
    - `staff_portal_token_info`: Returns staff and business info from token only

  2. Changes
    - Adds `pin` column to store plain text PIN (for validation)
    - Adds `is_active` alias for `enabled` column
    - Adds `access_token` alias for `token` column

  3. Security
    - Functions use SECURITY DEFINER to bypass RLS
    - Validates token and PIN before returning data
*/

-- =====================================================
-- 0. Drop existing functions
-- =====================================================
DROP FUNCTION IF EXISTS staff_portal_validate(uuid, text);
DROP FUNCTION IF EXISTS staff_portal_token_info(uuid);

-- =====================================================
-- 1. Add pin column if it doesn't exist
-- =====================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'staff_portal_access' AND column_name = 'pin'
  ) THEN
    ALTER TABLE staff_portal_access ADD COLUMN pin text;
  END IF;
END $$;

-- =====================================================
-- 2. Add is_active column as alias for enabled
-- =====================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'staff_portal_access' AND column_name = 'is_active'
  ) THEN
    ALTER TABLE staff_portal_access ADD COLUMN is_active boolean DEFAULT true;
    -- Copy values from enabled to is_active
    UPDATE staff_portal_access SET is_active = enabled;
  END IF;
END $$;

-- =====================================================
-- 3. Add access_token column as alias for token
-- =====================================================
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'staff_portal_access' AND column_name = 'access_token'
  ) THEN
    ALTER TABLE staff_portal_access ADD COLUMN access_token uuid;
    -- Copy values from token to access_token
    UPDATE staff_portal_access SET access_token = token;
  END IF;
  
  -- Add unique constraint if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'staff_portal_access_access_token_key'
  ) THEN
    ALTER TABLE staff_portal_access ADD CONSTRAINT staff_portal_access_access_token_key UNIQUE (access_token);
  END IF;
END $$;

-- =====================================================
-- 4. Function to get token info (without PIN validation)
-- =====================================================
CREATE OR REPLACE FUNCTION staff_portal_token_info(
  p_token uuid
)
RETURNS TABLE(
  staff_name text,
  business_name text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_staff_name text;
  v_business_name text;
BEGIN
  -- Get staff name and business name from token
  SELECT
    s.nome,
    COALESCE(b.name, 'Salão de Beleza')
  INTO v_staff_name, v_business_name
  FROM staff_portal_access spa
  JOIN staff s ON s.id = spa.staff_id
  LEFT JOIN auth.users u ON u.id = spa.user_id
  LEFT JOIN businesses b ON b.user_id = spa.user_id
  WHERE (spa.token = p_token OR spa.access_token = p_token)
    AND (spa.enabled = true OR spa.is_active = true);

  IF v_staff_name IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY SELECT v_staff_name, v_business_name;
END;
$$;

-- =====================================================
-- 5. Function to validate token and PIN
-- =====================================================
CREATE OR REPLACE FUNCTION staff_portal_validate(
  p_token uuid,
  p_pin text
)
RETURNS TABLE(
  ok boolean,
  staff_name text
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
  -- Get staff info from token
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
    RETURN QUERY SELECT false, NULL::text;
    RETURN;
  END IF;

  -- Validate PIN (try plain text first, then hashed)
  IF v_stored_pin IS NOT NULL AND v_stored_pin = p_pin THEN
    -- Plain text PIN matches
    RETURN QUERY SELECT true, v_staff_name;
    RETURN;
  ELSIF v_pin_hash IS NOT NULL AND v_pin_hash = crypt(p_pin, v_pin_hash) THEN
    -- Hashed PIN matches
    RETURN QUERY SELECT true, v_staff_name;
    RETURN;
  ELSE
    -- PIN doesn't match
    RETURN QUERY SELECT false, NULL::text;
    RETURN;
  END IF;
END;
$$;

-- =====================================================
-- 6. Update existing staff_portal_access records
-- =====================================================
-- This ensures all existing records have the new columns populated
UPDATE staff_portal_access
SET
  access_token = COALESCE(access_token, token),
  is_active = COALESCE(is_active, enabled)
WHERE access_token IS NULL OR is_active IS NULL;

-- =====================================================
-- 7. Grant permissions
-- =====================================================
GRANT EXECUTE ON FUNCTION staff_portal_token_info(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION staff_portal_validate(uuid, text) TO anon, authenticated;
