/*
  # Staff Portal Client Create Function

  1. Purpose
    - Allows staff portal users to create new clients with validation
    - Authenticates using staff portal token and PIN
    - Prevents duplicate clients by checking existing phone numbers

  2. New Functions
    - `staff_portal_client_create(p_token uuid, p_pin text, p_name text, p_phone text, p_email text)`
      - Validates staff portal access via token and PIN
      - Normalizes phone number (removes non-numeric characters)
      - Checks for existing client with same phone number
      - Creates new client or returns existing one
      - Returns client data: id, name, phone, email

  3. Security
    - Function validates staff portal access before any operation
    - Only creates clients for the authenticated user's salon
    - Prevents unauthorized access through token/PIN validation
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
  v_normalized_phone text;
  v_existing_client_id uuid;
  v_client_id uuid;
  v_result jsonb;
BEGIN
  -- Validate token and PIN
  SELECT spa.user_id, spa.staff_id
  INTO v_user_id, v_staff_id
  FROM staff_portal_access spa
  WHERE spa.access_token = p_token
    AND spa.pin = p_pin
    AND spa.is_active = true;

  IF v_user_id IS NULL THEN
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