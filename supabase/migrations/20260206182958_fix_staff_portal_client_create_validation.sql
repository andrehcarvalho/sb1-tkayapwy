/*
  # Fix Staff Portal Client Create Validation

  1. Problem
    - staff_portal_client_create uses inconsistent validation logic compared to staff_portal_validate
    - Only checks access_token (not token) and only checks plain text pin (not pin_hash)
    - This causes "Token ou PIN inválido" error even with valid credentials

  2. Solution
    - Update validation logic to match staff_portal_validate
    - Check both token and access_token columns
    - Check both pin (plain text) and pin_hash (hashed)
    - Check both is_active and enabled columns

  3. Security
    - Maintains same security level as before
    - Uses same validation pattern as staff_portal_validate
*/

CREATE OR REPLACE FUNCTION staff_portal_client_create(
  p_token uuid,
  p_pin text,
  p_name text,
  p_phone text,
  p_email text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
  v_staff_id uuid;
  v_stored_pin text;
  v_pin_hash text;
  v_enabled boolean;
  v_normalized_phone text;
  v_existing_client_id uuid;
  v_client_id uuid;
  v_result jsonb;
BEGIN
  -- Validate token and PIN (same logic as staff_portal_validate)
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
    RAISE EXCEPTION 'Token ou PIN inválido';
  END IF;

  -- Validate PIN (try plain text first, then hashed)
  IF NOT (
    (v_stored_pin IS NOT NULL AND v_stored_pin = p_pin) OR
    (v_pin_hash IS NOT NULL AND v_pin_hash = crypt(p_pin, v_pin_hash))
  ) THEN
    RAISE EXCEPTION 'Token ou PIN inválido';
  END IF;

  -- Validate required fields
  IF p_name IS NULL OR trim(p_name) = '' THEN
    RAISE EXCEPTION 'Nome é obrigatório';
  END IF;

  IF p_phone IS NULL OR trim(p_phone) = '' THEN
    RAISE EXCEPTION 'Telefone é obrigatório';
  END IF;

  -- Normalize phone (remove non-numeric characters)
  v_normalized_phone := regexp_replace(p_phone, '[^0-9]', '', 'g');

  IF length(v_normalized_phone) < 10 THEN
    RAISE EXCEPTION 'Telefone inválido. Mínimo 10 dígitos';
  END IF;

  -- Check for existing client with same phone
  SELECT id INTO v_existing_client_id
  FROM clients
  WHERE user_id = v_user_id
    AND regexp_replace(phone, '[^0-9]', '', 'g') = v_normalized_phone
  LIMIT 1;

  IF v_existing_client_id IS NOT NULL THEN
    -- Return existing client
    SELECT jsonb_build_object(
      'id', id,
      'name', name,
      'phone', phone,
      'email', email,
      'phone_country', phone_country
    )
    INTO v_result
    FROM clients
    WHERE id = v_existing_client_id;

    RETURN v_result;
  END IF;

  -- Create new client
  INSERT INTO clients (
    user_id,
    name,
    phone,
    email,
    phone_country
  )
  VALUES (
    v_user_id,
    trim(p_name),
    v_normalized_phone,
    NULLIF(trim(p_email), ''),
    'BR'
  )
  RETURNING id INTO v_client_id;

  -- Return created client
  SELECT jsonb_build_object(
    'id', id,
    'name', name,
    'phone', phone,
    'email', email,
    'phone_country', phone_country
  )
  INTO v_result
  FROM clients
  WHERE id = v_client_id;

  RETURN v_result;
END;
$$;

-- Grant permissions
GRANT EXECUTE ON FUNCTION staff_portal_client_create(uuid, text, text, text, text) TO anon, authenticated;
