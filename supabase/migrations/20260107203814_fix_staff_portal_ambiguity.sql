/*
  # Fix Staff Portal Column Ambiguity and Missing Table Reference

  1. Changes
    - Fixes `staff_portal_token_info` to remove non-existent `businesses` table reference
    - Fixes column ambiguity in UPDATE statements (access_token, is_active, token, enabled)
    - Recreates `staff_portal_upsert_access` with properly qualified columns
    - Updates existing records with proper qualification

  2. Security
    - Maintains SECURITY DEFINER for secure access
    - All functions properly validate tokens and PINs
*/

-- =====================================================
-- 1. Fix staff_portal_token_info (remove businesses table)
-- =====================================================
DROP FUNCTION IF EXISTS staff_portal_token_info(uuid);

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
  -- Get staff name (business table doesn't exist, use default)
  SELECT
    s.nome,
    'Meu Salão'
  INTO v_staff_name, v_business_name
  FROM staff_portal_access spa
  JOIN staff s ON s.id = spa.staff_id
  WHERE (spa.token = p_token OR spa.access_token = p_token)
    AND (spa.enabled = true OR spa.is_active = true);

  IF v_staff_name IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY SELECT v_staff_name, v_business_name;
END;
$$;

GRANT EXECUTE ON FUNCTION staff_portal_token_info(uuid) TO anon, authenticated;

-- =====================================================
-- 2. Fix staff_portal_upsert_access (qualify all columns)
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
      UPDATE public.staff_portal_access spa
        SET pin = p_pin,
            pin_hash = crypt(p_pin, gen_salt('bf'::text)),
            access_token = COALESCE(spa.access_token, spa.token),
            is_active = COALESCE(spa.is_active, spa.enabled),
            updated_at = now()
      WHERE spa.staff_id = p_staff_id;
      v_pin_out := p_pin;
    ELSE
      -- Ensure access_token and is_active are set even if no new PIN
      UPDATE public.staff_portal_access spa
        SET access_token = COALESCE(spa.access_token, spa.token),
            is_active = COALESCE(spa.is_active, spa.enabled),
            updated_at = now()
      WHERE spa.staff_id = p_staff_id;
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

-- =====================================================
-- 3. Fix existing records with proper column qualification
-- =====================================================
-- Update existing staff_portal_access records ensuring no ambiguity
UPDATE staff_portal_access spa
SET
  access_token = COALESCE(spa.access_token, spa.token),
  is_active = COALESCE(spa.is_active, spa.enabled)
WHERE spa.access_token IS NULL OR spa.is_active IS NULL;