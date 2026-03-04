/*
  # Fix Weekly Occupancy to Use Salon Hours

  Updates the get_weekly_occupancy function to calculate available hours based on:
  - Salon opening hours (from salon_hours table)
  - Number of active staff members
  - Available hours = salon hours × number of staff × days in period

  This removes the need to configure individual staff shifts.
*/

DROP FUNCTION IF EXISTS get_weekly_occupancy(uuid, date, date);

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
  v_staff_count integer;
BEGIN
  -- Conta profissionais ativos
  SELECT COUNT(*) INTO v_staff_count
  FROM staff
  WHERE user_id = p_user_id
    AND ativo = true;

  -- Se não houver profissionais, assume 1 para não quebrar o cálculo
  IF v_staff_count = 0 THEN
    v_staff_count := 1;
  END IF;

  RETURN QUERY
  WITH day_series AS (
    SELECT generate_series(0, 6) as dow
  ),
  days_count AS (
    -- Conta quantos dias de cada tipo existem no período
    SELECT 
      EXTRACT(DOW FROM d)::integer as dow,
      COUNT(*) as num_days
    FROM generate_series(p_start_date, p_end_date, '1 day'::interval) d
    GROUP BY EXTRACT(DOW FROM d)::integer
  ),
  salon_hours_per_day AS (
    -- Pega as horas do salão por dia da semana
    SELECT 
      sh.day_of_week as dow,
      CASE 
        WHEN sh.is_open AND sh.open_time IS NOT NULL AND sh.close_time IS NOT NULL
        THEN EXTRACT(EPOCH FROM (sh.close_time - sh.open_time)) / 3600.0
        ELSE 0
      END as hours_per_day
    FROM salon_hours sh
    WHERE sh.user_id = p_user_id
  ),
  booked_hours_calc AS (
    -- Calcula horas reservadas por dia da semana
    SELECT 
      EXTRACT(DOW FROM a.date)::integer as dow,
      SUM(s.duration_minutes / 60.0) as total_hours
    FROM appointments a
    INNER JOIN services s ON a.service_id = s.id
    WHERE a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status IN ('finalizado', 'pendente')
    GROUP BY EXTRACT(DOW FROM a.date)::integer
  ),
  appointment_counts AS (
    -- Conta agendamentos por dia da semana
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
    -- Horas disponíveis = horas do salão × profissionais × dias no período
    ROUND(COALESCE(sh.hours_per_day, 0) * v_staff_count * COALESCE(dc.num_days, 0), 2)::numeric as available_hours,
    ROUND(COALESCE(bh.total_hours, 0), 2)::numeric as booked_hours,
    CASE 
      WHEN COALESCE(sh.hours_per_day, 0) * v_staff_count * COALESCE(dc.num_days, 0) > 0 
      THEN ROUND((COALESCE(bh.total_hours, 0) / (sh.hours_per_day * v_staff_count * dc.num_days) * 100), 2)::numeric
      ELSE 0::numeric
    END as occupancy_rate,
    COALESCE(ac.count, 0)::bigint as appointment_count
  FROM day_series ds
  LEFT JOIN days_count dc ON ds.dow = dc.dow
  LEFT JOIN salon_hours_per_day sh ON ds.dow = sh.dow
  LEFT JOIN booked_hours_calc bh ON ds.dow = bh.dow
  LEFT JOIN appointment_counts ac ON ds.dow = ac.dow
  ORDER BY ds.dow;
END;
$$;

GRANT EXECUTE ON FUNCTION get_weekly_occupancy TO authenticated;

COMMENT ON FUNCTION get_weekly_occupancy IS 'Calculates weekly occupancy based on salon hours × active staff count';
