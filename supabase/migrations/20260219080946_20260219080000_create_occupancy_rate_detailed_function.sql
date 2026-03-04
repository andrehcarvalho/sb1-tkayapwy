/*
  # Create Occupancy Rate Detailed Function
  
  1. New Function
    - `get_occupancy_rate_detailed` - Returns detailed occupancy breakdown by staff member
  
  2. Return Columns
    - staff_id (uuid) - Professional identifier
    - staff_name (text) - Professional name
    - uses_custom_shifts (boolean) - Whether professional has custom shifts configured
    - shift_minutes (numeric) - Total minutes from staff_shifts
    - salon_minutes (numeric) - Total minutes from salon_hours (fallback)
    - blocked_minutes (numeric) - Total minutes blocked by time-off
    - available_minutes (numeric) - Final available minutes after blocks
    - occupied_minutes (numeric) - Total minutes occupied by appointments
    - free_minutes (numeric) - Available but not occupied
    - occupancy_rate (numeric) - Percentage of occupancy
    - appointment_count (integer) - Number of appointments
  
  3. Purpose
    - Provide transparent breakdown of occupancy calculation per professional
    - Show exactly how available time is calculated
    - Help users understand and optimize their scheduling
*/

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
