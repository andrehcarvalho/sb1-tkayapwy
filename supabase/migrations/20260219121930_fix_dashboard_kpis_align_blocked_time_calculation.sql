/*
  # Fix Dashboard KPIs - Align Blocked Time Calculation with Detailed Occupancy Logic

  ## Problem
  The get_dashboard_kpis function currently calculates blocked minutes incorrectly:
  - It counts the FULL DURATION of time-off entries (lines 215-238)
  - Example: Time-off from 15:00-22:00 counts as 7 hours
  - This is wrong if the work day ends at 18:00 (should only count 3 hours: 15:00-18:00)
  - This inflates blocked minutes, reduces available minutes, and artificially INCREASES occupancy rate
  
  Current behavior:
  - Overview card shows 15.4% occupancy
  - Detailed page shows 12.7% occupancy (correct)
  
  ## Root Cause
  The staff_blocked_minutes CTE does NOT intersect time-off with actual work hours.
  It should only count time-off that overlaps with work schedules (staff_shifts or salon_hours).
  
  ## Solution
  Replace the staff_blocked_minutes CTE with the proven logic from get_occupancy_rate_detailed:
  1. Generate series of dates affected by each time-off entry
  2. For each day, determine work hours using LATERAL join:
     - Check staff_shifts first (custom schedules)
     - Fallback to salon_hours if no shifts exist
  3. Calculate intersection: LEAST(time_off_end, work_end) - GREATEST(time_off_start, work_start)
  4. Only count positive intersections (use GREATEST with 0)
  5. Automatically ignores closed days (NULL work hours)
  
  ## Expected Result
  After this fix, the overview card occupancy will decrease from 15.4% to approximately 12.7%,
  matching the detailed page calculation.
  
  ## Example Scenario
  
  BEFORE (incorrect):
  - Work hours: 9:00-18:00
  - Time-off: 15:00-22:00
  - Blocked minutes counted: 420 minutes (7 hours)
  - Available minutes: 540 - 420 = 120 minutes
  - Occupancy: 80 / 120 = 66.7% (too high!)
  
  AFTER (correct):
  - Work hours: 9:00-18:00
  - Time-off: 15:00-22:00
  - Blocked minutes counted: 180 minutes (3 hours, only 15:00-18:00)
  - Available minutes: 540 - 180 = 360 minutes
  - Occupancy: 80 / 360 = 22.2% (correct)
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
    -- Only count the intersection with actual work hours
    SELECT
      st.id,
      COALESCE(SUM(
        CASE
          -- Calculate the intersection of time-off with work hours
          WHEN work_hours.work_start IS NOT NULL AND work_hours.work_end IS NOT NULL
          THEN GREATEST(0,
            EXTRACT(EPOCH FROM (
              LEAST(
                sto.ends_at,
                (d.day::date + work_hours.work_end)::timestamptz
              ) -
              GREATEST(
                sto.starts_at,
                (d.day::date + work_hours.work_start)::timestamptz
              )
            )) / 60
          )
          ELSE 0
        END
      ), 0) as blocked_minutes
    FROM staff st
    LEFT JOIN staff_time_off sto ON st.id = sto.staff_id
      AND sto.user_id = p_user_id
    LEFT JOIN LATERAL (
      -- Generate series of dates affected by this time-off
      SELECT generate_series(
        GREATEST(p_start_date, sto.starts_at::date),
        LEAST(p_end_date, sto.ends_at::date),
        '1 day'::interval
      )::date as day
    ) d ON sto.id IS NOT NULL
    LEFT JOIN LATERAL (
      -- Determine work hours for this specific day
      -- First check if staff has custom shifts
      SELECT
        COALESCE(
          (SELECT ss.start_time FROM staff_shifts ss
           WHERE ss.staff_id = st.id
           AND ss.weekday = EXTRACT(DOW FROM d.day)::integer
           LIMIT 1),
          -- Fallback to salon_hours if no custom shift
          (SELECT sh.open_time FROM salon_hours sh
           WHERE sh.user_id = p_user_id
           AND sh.weekday = EXTRACT(DOW FROM d.day)::integer
           AND sh.is_open = true
           LIMIT 1)
        ) as work_start,
        COALESCE(
          (SELECT ss.end_time FROM staff_shifts ss
           WHERE ss.staff_id = st.id
           AND ss.weekday = EXTRACT(DOW FROM d.day)::integer
           LIMIT 1),
          -- Fallback to salon_hours if no custom shift
          (SELECT sh.close_time FROM salon_hours sh
           WHERE sh.user_id = p_user_id
           AND sh.weekday = EXTRACT(DOW FROM d.day)::integer
           AND sh.is_open = true
           LIMIT 1)
        ) as work_end
    ) work_hours ON d.day IS NOT NULL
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

COMMENT ON FUNCTION get_dashboard_kpis IS 'Calculates dashboard KPIs with occupancy rate using work-hour-intersected time-off blocks (aligned with get_occupancy_rate_detailed logic)';