/*
  # Fix Dashboard KPIs - Correct Sales Column Names

  1. Problem
    - Function was using wrong column names for sales table
    - sales.total_amount should be sales.total
    - sales.sale_date should be sales.closed_at

  2. Changes
    - Fix column references to match actual sales table schema
*/

CREATE OR REPLACE FUNCTION get_dashboard_kpis(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE(
  total_revenue numeric,
  total_appointments integer,
  new_clients integer,
  avg_ticket numeric,
  occupancy_rate numeric,
  conversion_rate numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_appointments_revenue numeric;
  v_sales_revenue numeric;
  v_total_revenue numeric;
  v_total_appointments integer;
  v_new_clients integer;
  v_avg_ticket numeric;
  v_total_minutes_occupied numeric;
  v_total_minutes_available numeric;
  v_occupancy_rate numeric;
BEGIN
  -- Calculate revenue from finalized appointments
  WITH appointment_service_totals AS (
    SELECT
      a.id as appointment_id,
      COALESCE(SUM(aps.unit_price), 0) as services_total,
      COUNT(aps.id) as services_count
    FROM appointments a
    LEFT JOIN appointment_services aps ON aps.appointment_id = a.id
    WHERE a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status = 'finalizado'
    GROUP BY a.id
  )
  SELECT COALESCE(SUM(
    CASE
      WHEN ast.services_count > 0
      THEN ast.services_total - COALESCE(a.discount_value, 0)
      ELSE COALESCE(a.service_revenue_price, 0) - COALESCE(a.discount_value, 0)
    END
  ), 0)
  INTO v_appointments_revenue
  FROM appointments a
  INNER JOIN appointment_service_totals ast ON ast.appointment_id = a.id
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status = 'finalizado';

  -- Calculate revenue from finalized sales (FIXED: use correct column names)
  SELECT COALESCE(SUM(s.total), 0)
  INTO v_sales_revenue
  FROM sales s
  WHERE s.user_id = p_user_id
    AND s.closed_at::date BETWEEN p_start_date AND p_end_date
    AND s.payment_status = 'paid';

  -- Total revenue = appointments + sales
  v_total_revenue := v_appointments_revenue + v_sales_revenue;

  -- Count total finalized appointments
  SELECT COUNT(*)
  INTO v_total_appointments
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status = 'finalizado';

  -- Calculate average ticket
  IF v_total_appointments > 0 THEN
    v_avg_ticket := v_total_revenue / v_total_appointments;
  ELSE
    v_avg_ticket := 0;
  END IF;

  -- Count new clients
  SELECT COUNT(DISTINCT a.client_id)
  INTO v_new_clients
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status = 'finalizado'
    AND a.client_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM appointments a2
      WHERE a2.user_id = p_user_id
        AND a2.client_id = a.client_id
        AND a2.date < p_start_date
        AND a2.status = 'finalizado'
    );

  -- Calculate total minutes occupied
  SELECT COALESCE(SUM(s.duration_minutes), 0)
  INTO v_total_minutes_occupied
  FROM appointments a
  INNER JOIN services s ON a.service_id = s.id
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status IN ('finalizado', 'pendente');

  -- Calculate total available minutes
  SELECT COALESCE(SUM(
    EXTRACT(EPOCH FROM (sh.close_time - sh.open_time)) / 60
  ), 0)
  INTO v_total_minutes_available
  FROM salon_hours sh
  CROSS JOIN generate_series(p_start_date, p_end_date, '1 day'::interval) AS dates(date)
  WHERE sh.user_id = p_user_id
    AND sh.is_open = true
    AND sh.weekday = CASE
      WHEN EXTRACT(ISODOW FROM dates.date) = 7 THEN 0
      ELSE EXTRACT(ISODOW FROM dates.date)::integer
    END;

  -- Calculate occupancy rate
  IF v_total_minutes_available > 0 THEN
    v_occupancy_rate := (v_total_minutes_occupied / v_total_minutes_available) * 100;
  ELSE
    v_occupancy_rate := 0;
  END IF;

  -- Return single row
  RETURN QUERY
  SELECT
    v_total_revenue,
    v_total_appointments,
    v_new_clients,
    v_avg_ticket,
    v_occupancy_rate,
    0::numeric as conversion_rate;
END;
$$;
