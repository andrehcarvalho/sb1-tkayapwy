/*
  # Fix Staff Portal Commissions Status Filter

  ## Problem
  The staff portal commission functions (`staff_portal_commissions_summary` and
  `staff_portal_commissions_statement`) are filtering appointments with status
  'concluido', but the actual status value in the database is 'finalizado'.

  This causes the commission tab in the staff portal to show zero values for
  all metrics (services count, commissions total, advances, balance).

  ## Solution
  Update both functions to filter by status = 'finalizado' instead of 'concluido'.

  ## Changes
  1. staff_portal_commissions_summary: Line 609 - Change status filter
  2. staff_portal_commissions_statement: Line 690 - Change status filter

  ## Security
  No changes to authentication or authorization logic.
  Staff can only access their own commission data.
*/

-- =====================================================
-- 1. Fix staff_portal_commissions_summary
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
    AND a.status = 'finalizado';
END;
$$;

-- =====================================================
-- 2. Fix staff_portal_commissions_statement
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
    AND a.status = 'finalizado'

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
