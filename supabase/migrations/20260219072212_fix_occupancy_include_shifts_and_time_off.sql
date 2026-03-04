/*
  # Fix Occupancy Rate - Include Staff Shifts and Time Off Blocks
  
  ## Problem
  Current occupancy calculations don't properly account for:
  1. Individual staff shifts (staff_shifts) - each professional may work different hours
  2. Staff time off blocks (staff_time_off) - vacations, sick leave, days off should reduce available hours
  
  ## Solution
  Update both get_staff_performance and get_weekly_occupancy to:
  1. Calculate available hours per professional considering:
     - If professional HAS shifts in staff_shifts: use those hours (ignore salon_hours.is_open)
     - If professional DOES NOT have shifts: inherit from salon_hours (respect is_open = false)
  2. Subtract time off blocks (staff_time_off) from available hours
  3. Handle partial day blocks by calculating exact time intersection
  
  ## Changes
  1. get_staff_performance: 
     - Update staff_available_minutes CTE to check for staff_shifts first
     - Add staff_blocked_minutes CTE to calculate time off reductions
     - Subtract blocked minutes from available minutes
  
  2. get_weekly_occupancy:
     - Update salon_hours_per_day to aggregate hours from all staff (shifts or salon hours)
     - Add staff_blocked_hours CTE to calculate time off per day of week
     - Subtract blocked hours from available hours
*/

-- =====================================================
-- 1. Update get_staff_performance
-- =====================================================

CREATE OR REPLACE FUNCTION get_staff_performance(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE(
  staff_id uuid,
  staff_name text,
  total_revenue numeric,
  appointment_count bigint,
  avg_ticket numeric,
  occupancy_rate numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH staff_revenue AS (
    -- Revenue per professional (with appointment_services support)
    SELECT 
      st.id,
      st.nome,
      COALESCE(SUM(
        CASE
          -- If appointment has multiple services, sum them
          WHEN aps_count.service_count > 0
          THEN aps_count.services_total - COALESCE(a.discount_value, 0)
          -- Otherwise, use legacy service_revenue_price field
          ELSE COALESCE(a.service_revenue_price, 0) - COALESCE(a.discount_value, 0)
        END
      ), 0) as revenue,
      COUNT(a.id)::bigint as appt_count
    FROM staff st
    LEFT JOIN appointments a ON st.id = a.professional_id
      AND a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status = 'finalizado'
    LEFT JOIN LATERAL (
      SELECT 
        COUNT(aps.id) as service_count,
        COALESCE(SUM(aps.unit_price), 0) as services_total
      FROM appointment_services aps
      WHERE aps.appointment_id = a.id
    ) aps_count ON true
    WHERE st.user_id = p_user_id
      AND st.ativo = true
    GROUP BY st.id, st.nome
  ),
  staff_shifts_available AS (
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
  staff_available_minutes AS (
    -- Final available minutes = (shifts OR salon hours) - blocked minutes
    SELECT 
      sr.id,
      GREATEST(
        CASE 
          -- If staff has shifts defined, use shift minutes
          WHEN ssa.shift_minutes > 0 THEN ssa.shift_minutes
          -- Otherwise, use salon hours
          ELSE sha.salon_minutes
        END - COALESCE(sbm.blocked_minutes, 0),
        0
      ) as total_minutes
    FROM staff_revenue sr
    LEFT JOIN staff_shifts_available ssa ON sr.id = ssa.id
    LEFT JOIN salon_hours_available sha ON sr.id = sha.id
    LEFT JOIN staff_blocked_minutes sbm ON sr.id = sbm.id
  ),
  staff_booked_minutes AS (
    -- Occupied minutes per professional in the period (with appointment_services support)
    SELECT 
      st.id,
      COALESCE(SUM(
        CASE
          -- If appointment has multiple services, sum their durations
          WHEN aps_minutes.service_count > 0
          THEN aps_minutes.total_duration
          -- Otherwise, use legacy service duration via service_id
          ELSE COALESCE(s.duration_minutes, 0)
        END
      ), 0) as total_minutes
    FROM staff st
    LEFT JOIN appointments a ON st.id = a.professional_id
      AND a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status IN ('finalizado', 'pendente')
    LEFT JOIN services s ON a.service_id = s.id
    LEFT JOIN LATERAL (
      SELECT 
        COUNT(aps.id) as service_count,
        COALESCE(SUM(aps.duration_minutes), 0) as total_duration
      FROM appointment_services aps
      WHERE aps.appointment_id = a.id
    ) aps_minutes ON true
    WHERE st.user_id = p_user_id
      AND st.ativo = true
    GROUP BY st.id
  )
  SELECT 
    sr.id as staff_id,
    sr.nome as staff_name,
    sr.revenue as total_revenue,
    sr.appt_count as appointment_count,
    CASE 
      WHEN sr.appt_count > 0 
      THEN (sr.revenue / sr.appt_count)::numeric
      ELSE 0::numeric
    END as avg_ticket,
    CASE 
      WHEN COALESCE(sam.total_minutes, 0) > 0 
      THEN LEAST((COALESCE(sbm.total_minutes, 0) / sam.total_minutes * 100)::numeric, 100)
      ELSE 0::numeric
    END as occupancy_rate
  FROM staff_revenue sr
  LEFT JOIN staff_available_minutes sam ON sr.id = sam.id
  LEFT JOIN staff_booked_minutes sbm ON sr.id = sbm.id
  ORDER BY sr.revenue DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION get_staff_performance TO authenticated;

COMMENT ON FUNCTION get_staff_performance IS 'Calculates staff performance metrics considering individual shifts and time off blocks';

-- =====================================================
-- 2. Update get_weekly_occupancy
-- =====================================================

CREATE OR REPLACE FUNCTION get_weekly_occupancy(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE(
  day_of_week integer,
  day_name text,
  available_hours numeric,
  booked_hours numeric,
  occupancy_rate numeric,
  appointment_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_day_names text[] := ARRAY['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
BEGIN
  RETURN QUERY
  WITH day_series AS (
    SELECT generate_series(0, 6) as dow
  ),
  days_count AS (
    -- Count how many days of each type exist in the period
    SELECT 
      EXTRACT(DOW FROM d)::integer as dow,
      COUNT(*) as num_days
    FROM generate_series(p_start_date, p_end_date, '1 day'::interval) d
    GROUP BY EXTRACT(DOW FROM d)::integer
  ),
  staff_list AS (
    -- Active staff members
    SELECT id, nome
    FROM staff
    WHERE user_id = p_user_id
      AND ativo = true
  ),
  staff_hours_per_day AS (
    -- Hours per staff per day of week (considering shifts or salon hours)
    SELECT 
      sl.id as staff_id,
      ds.dow,
      CASE 
        -- If staff has shifts for this day, use shift hours
        WHEN ss.start_time IS NOT NULL AND ss.end_time IS NOT NULL
        THEN EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 3600.0
        -- Otherwise, use salon hours if salon is open
        WHEN sh.is_open AND sh.open_time IS NOT NULL AND sh.close_time IS NOT NULL
        THEN EXTRACT(EPOCH FROM (sh.close_time - sh.open_time)) / 3600.0
        ELSE 0
      END as hours_per_day
    FROM staff_list sl
    CROSS JOIN day_series ds
    LEFT JOIN staff_shifts ss ON sl.id = ss.staff_id AND ds.dow = ss.weekday
    LEFT JOIN salon_hours sh ON sh.user_id = p_user_id AND ds.dow = sh.weekday
  ),
  staff_blocked_hours_per_day AS (
    -- Hours blocked by time off per staff per day of week
    SELECT 
      sl.id as staff_id,
      EXTRACT(DOW FROM d.day)::integer as dow,
      SUM(
        EXTRACT(EPOCH FROM (
          LEAST(sto.ends_at, (d.day + interval '1 day')::timestamptz) - 
          GREATEST(sto.starts_at, d.day::timestamptz)
        )) / 3600.0
      ) as blocked_hours
    FROM staff_list sl
    LEFT JOIN staff_time_off sto ON sl.id = sto.staff_id
    LEFT JOIN LATERAL (
      SELECT generate_series(
        GREATEST(p_start_date, sto.starts_at::date),
        LEAST(p_end_date, sto.ends_at::date),
        '1 day'::interval
      )::date as day
    ) d ON sto.id IS NOT NULL
    WHERE sto.user_id = p_user_id
    GROUP BY sl.id, EXTRACT(DOW FROM d.day)::integer
  ),
  available_hours_per_day AS (
    -- Total available hours per day of week = sum of (staff hours - blocked hours) × days in period
    SELECT 
      shpd.dow,
      SUM(
        GREATEST(shpd.hours_per_day - COALESCE(sbhpd.blocked_hours, 0), 0)
      ) * COALESCE(dc.num_days, 0) as total_hours
    FROM staff_hours_per_day shpd
    LEFT JOIN staff_blocked_hours_per_day sbhpd 
      ON shpd.staff_id = sbhpd.staff_id 
      AND shpd.dow = sbhpd.dow
    LEFT JOIN days_count dc ON shpd.dow = dc.dow
    GROUP BY shpd.dow, dc.num_days
  ),
  booked_hours_calc AS (
    -- Calculate booked hours per day of week (with appointment_services support)
    SELECT 
      EXTRACT(DOW FROM a.date)::integer as dow,
      SUM(
        CASE
          -- If appointment has multiple services, sum their durations
          WHEN aps_minutes.service_count > 0
          THEN aps_minutes.total_duration / 60.0
          -- Otherwise, use legacy service duration via service_id
          ELSE COALESCE(s.duration_minutes, 0) / 60.0
        END
      ) as total_hours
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
    GROUP BY EXTRACT(DOW FROM a.date)::integer
  ),
  appointment_counts AS (
    -- Count appointments per day of week
    SELECT 
      EXTRACT(DOW FROM a.date)::integer as dow,
      COUNT(*) as count
    FROM appointments a
    WHERE a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status IN ('finalizado', 'pendente')
    GROUP BY EXTRACT(DOW FROM a.date)::integer
  )
  SELECT 
    ds.dow as day_of_week,
    v_day_names[ds.dow + 1] as day_name,
    ROUND(COALESCE(ahpd.total_hours, 0), 2)::numeric as available_hours,
    ROUND(COALESCE(bh.total_hours, 0), 2)::numeric as booked_hours,
    CASE 
      WHEN COALESCE(ahpd.total_hours, 0) > 0 
      THEN ROUND(LEAST((COALESCE(bh.total_hours, 0) / ahpd.total_hours * 100), 100), 2)::numeric
      ELSE 0::numeric
    END as occupancy_rate,
    COALESCE(ac.count, 0)::bigint as appointment_count
  FROM day_series ds
  LEFT JOIN available_hours_per_day ahpd ON ds.dow = ahpd.dow
  LEFT JOIN booked_hours_calc bh ON ds.dow = bh.dow
  LEFT JOIN appointment_counts ac ON ds.dow = ac.dow
  ORDER BY ds.dow;
END;
$$;

GRANT EXECUTE ON FUNCTION get_weekly_occupancy TO authenticated;

COMMENT ON FUNCTION get_weekly_occupancy IS 'Calculates weekly occupancy considering individual staff shifts and time off blocks';
