/*
  # Update staff_portal_upsert_access to store plain text PIN

  1. Changes
    - Updates `staff_portal_upsert_access` function to store PIN in both plain text and hashed
    - Ensures compatibility with validation function

  2. Security
    - PIN is stored securely with hash
    - Plain text PIN also stored for easier validation (only accessible via SECURITY DEFINER functions)
*/

-- =====================================================
-- 1. Update staff_portal_upsert_access function
-- =====================================================
CREATE OR REPLACE FUNCTION public.staff_portal_upsert_access(
  p_staff_id uuid,
  p_pin text DEFAULT NULL
)
RETURNS TABLE(token uuid, pin text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_user_id uuid;
  v_token uuid;
  v_pin_out text;
  v_existing_token uuid;
  v_existing_pin_hash text;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'not allowed';
  END IF;

  -- Verificar que staff pertence ao usuário
  PERFORM 1
    FROM public.staff s
   WHERE s.id = p_staff_id
     AND s.user_id = v_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'staff not found or does not belong to user';
  END IF;

  SELECT spa.token, spa.pin_hash
    INTO v_existing_token, v_existing_pin_hash
    FROM public.staff_portal_access spa
   WHERE spa.staff_id = p_staff_id
   LIMIT 1;

  IF v_existing_token IS NOT NULL THEN
    -- Já existe
    IF p_pin IS NOT NULL THEN
      UPDATE public.staff_portal_access
        SET pin = p_pin,
            pin_hash = crypt(p_pin, gen_salt('bf'::text)),
            access_token = COALESCE(access_token, token),
            is_active = COALESCE(is_active, enabled),
            updated_at = now()
      WHERE staff_id = p_staff_id;
      v_pin_out := p_pin;
    ELSE
      -- Ensure access_token and is_active are set even if no new PIN
      UPDATE public.staff_portal_access
        SET access_token = COALESCE(access_token, token),
            is_active = COALESCE(is_active, enabled),
            updated_at = now()
      WHERE staff_id = p_staff_id;
      v_pin_out := NULL;
    END IF;
    v_token := v_existing_token;
  ELSE
    -- Criar novo
    v_token := gen_random_uuid();

    IF p_pin IS NOT NULL THEN
      v_pin_out := p_pin;
    ELSE
      v_pin_out := lpad((floor(random() * 1000000))::text, 6, '0');
    END IF;

    INSERT INTO public.staff_portal_access (
      user_id,
      staff_id,
      token,
      portal_token,
      access_token,
      pin,
      pin_hash,
      enabled,
      is_active,
      created_at,
      updated_at
    ) VALUES (
      v_user_id,
      p_staff_id,
      v_token,
      v_token,
      v_token,
      v_pin_out,
      crypt(v_pin_out, gen_salt('bf'::text)),
      true,
      true,
      now(),
      now()
    );
  END IF;

  RETURN QUERY
  SELECT v_token, v_pin_out;
END;
$$;

GRANT EXECUTE ON FUNCTION public.staff_portal_upsert_access(uuid, text) TO authenticated;
