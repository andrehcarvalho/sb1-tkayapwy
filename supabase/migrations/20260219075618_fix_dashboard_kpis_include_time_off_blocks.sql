/*
  # Fix Dashboard KPIs - Include Staff Time Off Blocks in Occupancy Calculation

  ## Problem
  The global occupancy rate in Dashboard KPIs (Relatórios > Visão Geral) does not account for:
  1. Staff time-off blocks (staff_time_off table) - vacations, sick leave, days off
  2. Individual staff shifts (staff_shifts) - each professional may work different hours
  3. Only active staff should contribute to available minutes

  This causes the occupancy rate to remain unchanged when professionals have blocked hours,
  making the metric inaccurate and misleading.

  ## Solution
  Update get_dashboard_kpis to calculate available minutes per active professional:
  1. If professional HAS shifts in staff_shifts: use those hours (ignore salon_hours.is_open)
  2. If professional DOES NOT have shifts: inherit from salon_hours (respect is_open = false)
  3. Subtract time off blocks (staff_time_off) from available hours
  4. Handle partial day blocks by calculating exact time intersection
  5. Sum available minutes across ALL active professionals

  ## Example Scenario

  BEFORE (incorrect):
  - Salon open: Mon-Fri 9am-6pm (9 hours/day × 5 days = 45 hours)
  - Professional A blocked: Mon 9am-12pm (3 hours)
  - Occupancy calculation: occupied_hours / 45 hours
  - Result: Time off does NOT reduce available hours

  AFTER (correct):
  - Professional A available: (9 hours × 5 days) - 3 hours = 42 hours
  - Professional B available: 9 hours × 5 days = 45 hours (no blocks)
  - Total available: 42 + 45 = 87 hours
  - Occupancy calculation: occupied_hours / 87 hours
  - Result: Time off CORRECTLY reduces available hours

  ## Technical Details

  The function now uses the same proven logic from get_staff_performance (lines 82-163):
  - staff_shifts_available: Minutes from staff_shifts table per professional
  - salon_hours_available: Minutes from salon_hours (fallback) per professional
  - staff_blocked_minutes: Minutes blocked by staff_time_off per professional
  - staff_total_available: (shifts OR salon hours) - blocked minutes, never negative

  Time intersection calculation for partial blocks:
  - For each block, generate series of days in the analysis period
  - Calculate minutes per day: LEAST(ends_at, end_of_day) - GREATEST(starts_at, start_of_day)
  - Sum across all days and all blocks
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

  -- Calculate revenue from finalized sales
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

  -- Calculate total minutes occupied (with appointment_services support)
  WITH appointment_minutes AS (
    SELECT
      a.id,
      CASE
        -- If appointment has multiple services, sum their durations
        WHEN aps_minutes.service_count > 0
        THEN aps_minutes.total_duration
        -- Otherwise, use legacy service duration via service_id
        ELSE COALESCE(s.duration_minutes, 0)
      END as minutes
    FROM appointments a
    LEFT JOIN services s ON a.service_id = s.id
    LEFT JOIN LATERAL (
      SELECT
        COUNT(aps.id) as service_count,
        COALESCE(SUM(aps.duration_minutes), 0) as total_duration
      FROM appointment_services aps
      WHERE aps.appointment_id = a.id
    ) aps_minutes ON true
    WHERE a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status IN ('finalizado', 'pendente')
  )
  SELECT COALESCE(SUM(minutes), 0)
  INTO v_total_minutes_occupied
  FROM appointment_minutes;

  -- Calculate total available minutes considering individual staff schedules and time off
  WITH staff_shifts_available AS (
    -- Minutes available from staff_shifts per professional
    SELECT
      st.id,
      COALESCE(SUM(
        (EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 60) * (
          SELECT COUNT(*)::numeric
          FROM generate_series(p_start_date, p_end_date, '1 day'::interval) d
          WHERE EXTRACT(DOW FROM d)::integer = ss.weekday
        )
      ), 0) as shift_minutes
    FROM staff st
    LEFT JOIN staff_shifts ss ON st.id = ss.staff_id
    WHERE st.user_id = p_user_id
      AND st.ativo = true
    GROUP BY st.id
  ),
  salon_hours_available AS (
    -- Minutes available from salon_hours (fallback when no shifts defined)
    SELECT
      st.id,
      COALESCE(SUM(
        CASE
          WHEN sh.is_open AND sh.open_time IS NOT NULL AND sh.close_time IS NOT NULL
          THEN (EXTRACT(EPOCH FROM (sh.close_time - sh.open_time)) / 60) * (
            SELECT COUNT(*)::numeric
            FROM generate_series(p_start_date, p_end_date, '1 day'::interval) d
            WHERE EXTRACT(DOW FROM d)::integer = sh.weekday
          )
          ELSE 0
        END
      ), 0) as salon_minutes
    FROM staff st
    CROSS JOIN salon_hours sh
    WHERE st.user_id = p_user_id
      AND sh.user_id = p_user_id
      AND st.ativo = true
    GROUP BY st.id
  ),
  staff_blocked_minutes AS (
    -- Minutes blocked by time off per professional
    SELECT
      st.id,
      COALESCE(SUM(
        -- Calculate minutes blocked per day in the period
        EXTRACT(EPOCH FROM (
          LEAST(sto.ends_at, (d.day + interval '1 day')::timestamptz) -
          GREATEST(sto.starts_at, d.day::timestamptz)
        )) / 60
      ), 0) as blocked_minutes
    FROM staff st
    LEFT JOIN staff_time_off sto ON st.id = sto.staff_id
      AND sto.user_id = p_user_id
    LEFT JOIN LATERAL (
      SELECT generate_series(
        GREATEST(p_start_date, sto.starts_at::date),
        LEAST(p_end_date, sto.ends_at::date),
        '1 day'::interval
      )::date as day
    ) d ON sto.id IS NOT NULL
    WHERE st.user_id = p_user_id
      AND st.ativo = true
    GROUP BY st.id
  ),
  staff_total_available AS (
    -- Final available minutes per staff = (shifts OR salon hours) - blocked minutes
    SELECT
      st.id,
      GREATEST(
        CASE
          -- If staff has shifts defined, use shift minutes
          WHEN ssa.shift_minutes > 0 THEN ssa.shift_minutes
          -- Otherwise, use salon hours
          ELSE sha.salon_minutes
        END - COALESCE(sbm.blocked_minutes, 0),
        0
      ) as total_minutes
    FROM staff st
    LEFT JOIN staff_shifts_available ssa ON st.id = ssa.id
    LEFT JOIN salon_hours_available sha ON st.id = sha.id
    LEFT JOIN staff_blocked_minutes sbm ON st.id = sbm.id
    WHERE st.user_id = p_user_id
      AND st.ativo = true
  )
  SELECT COALESCE(SUM(total_minutes), 0)
  INTO v_total_minutes_available
  FROM staff_total_available;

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

GRANT EXECUTE ON FUNCTION get_dashboard_kpis TO authenticated;

COMMENT ON FUNCTION get_dashboard_kpis IS 'Calculates dashboard KPIs with occupancy rate considering individual staff shifts and time off blocks';
