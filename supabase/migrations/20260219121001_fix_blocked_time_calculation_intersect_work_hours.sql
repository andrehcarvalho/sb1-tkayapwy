/*
  # Fix Blocked Time Calculation - Only Count Work Hours

  1. Problem
    - Current calculation counts full duration of time-off entries
    - Example: time-off from 15:00-22:00 counts as 7 hours, even if work ends at 18:00
    - Should only count the intersection with actual work hours (3 hours in this example)
    - Should ignore time-off on non-working days (salon closed days)

  2. Solution
    - Replace staff_blocked_minutes CTE to intersect time-off with work schedules
    - For staff with custom shifts: intersect with their staff_shifts
    - For staff without shifts: intersect with salon_hours
    - Calculate overlap: MAX(time_off_start, work_start) to MIN(time_off_end, work_end)
    - Only count positive intersections
    - Completely ignore days where salon is closed (is_open = false)

  3. Changes
    - Update staff_blocked_minutes CTE in get_occupancy_rate_detailed function
    - Add logic to determine work hours per weekday
    - Calculate time intersection per day
    - Filter out non-working days
*/

DROP FUNCTION IF EXISTS get_occupancy_rate_detailed(uuid, date, date);

CREATE OR REPLACE FUNCTION get_occupancy_rate_detailed(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE(
  staff_id uuid,
  staff_name text,
  uses_custom_shifts boolean,
  shift_minutes numeric,
  salon_minutes numeric,
  blocked_minutes numeric,
  available_minutes numeric,
  occupied_minutes numeric,
  free_minutes numeric,
  occupancy_rate numeric,
  appointment_count integer
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH staff_shifts_available AS (
    -- Minutes available from staff_shifts per professional
    SELECT
      st.id,
      st.nome as name,
      COALESCE(SUM(
        (EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 60) * (
          SELECT COUNT(*)::numeric
          FROM generate_series(p_start_date, p_end_date, '1 day'::interval) d
          WHERE EXTRACT(DOW FROM d)::integer = ss.weekday
        )
      ), 0) as shift_minutes,
      COUNT(DISTINCT ss.id) > 0 as has_shifts
    FROM staff st
    LEFT JOIN staff_shifts ss ON st.id = ss.staff_id
    WHERE st.user_id = p_user_id
      AND st.ativo = true
    GROUP BY st.id, st.nome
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
  staff_occupied_minutes AS (
    -- Minutes occupied by appointments per professional
    SELECT
      a.professional_id,
      COALESCE(SUM(
        CASE
          -- If appointment has multiple services, sum their durations
          WHEN aps_minutes.service_count > 0
          THEN aps_minutes.total_duration
          -- Otherwise, use legacy service duration via service_id
          ELSE COALESCE(s.duration_minutes, 0)
        END
      ), 0) as occupied_minutes,
      COUNT(a.id) as appointment_count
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
      AND a.professional_id IS NOT NULL
    GROUP BY a.professional_id
  )
  SELECT
    st.id as staff_id,
    ssa.name as staff_name,
    ssa.has_shifts as uses_custom_shifts,
    ssa.shift_minutes,
    sha.salon_minutes,
    COALESCE(sbm.blocked_minutes, 0) as blocked_minutes,
    GREATEST(
      CASE
        -- If staff has shifts defined, use shift minutes
        WHEN ssa.shift_minutes > 0 THEN ssa.shift_minutes
        -- Otherwise, use salon hours
        ELSE sha.salon_minutes
      END - COALESCE(sbm.blocked_minutes, 0),
      0
    ) as available_minutes,
    COALESCE(som.occupied_minutes, 0) as occupied_minutes,
    GREATEST(
      CASE
        WHEN ssa.shift_minutes > 0 THEN ssa.shift_minutes
        ELSE sha.salon_minutes
      END - COALESCE(sbm.blocked_minutes, 0) - COALESCE(som.occupied_minutes, 0),
      0
    ) as free_minutes,
    CASE
      WHEN (
        CASE
          WHEN ssa.shift_minutes > 0 THEN ssa.shift_minutes
          ELSE sha.salon_minutes
        END - COALESCE(sbm.blocked_minutes, 0)
      ) > 0
      THEN (COALESCE(som.occupied_minutes, 0) / (
        CASE
          WHEN ssa.shift_minutes > 0 THEN ssa.shift_minutes
          ELSE sha.salon_minutes
        END - COALESCE(sbm.blocked_minutes, 0)
      )) * 100
      ELSE 0
    END as occupancy_rate,
    COALESCE(som.appointment_count, 0)::integer as appointment_count
  FROM staff st
  LEFT JOIN staff_shifts_available ssa ON st.id = ssa.id
  LEFT JOIN salon_hours_available sha ON st.id = sha.id
  LEFT JOIN staff_blocked_minutes sbm ON st.id = sbm.id
  LEFT JOIN staff_occupied_minutes som ON st.id = som.professional_id
  WHERE st.user_id = p_user_id
    AND st.ativo = true
  ORDER BY ssa.name;
END;
$$;
