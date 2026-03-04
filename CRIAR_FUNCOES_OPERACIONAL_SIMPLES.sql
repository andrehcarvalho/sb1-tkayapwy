-- =====================================================
-- CRIAR FUNÇÕES OPERACIONAIS COM FALLBACK PARA SALON_HOURS
-- =====================================================

-- DROP existing functions
DROP FUNCTION IF EXISTS get_weekly_occupancy(uuid, date, date);
DROP FUNCTION IF EXISTS get_staff_performance(uuid, date, date);

-- =====================================================
-- 1. get_weekly_occupancy
-- Usa staff_shifts se existir, senão usa salon_hours
-- =====================================================
CREATE OR REPLACE FUNCTION get_weekly_occupancy(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE (
  day_of_week integer,
  day_name text,
  available_hours numeric,
  booked_hours numeric,
  occupancy_rate numeric,
  appointment_count bigint
) AS $$
BEGIN
  RETURN QUERY
  WITH day_names AS (
    SELECT * FROM (VALUES
      (0, 'Domingo'),
      (1, 'Segunda-feira'),
      (2, 'Terça-feira'),
      (3, 'Quarta-feira'),
      (4, 'Quinta-feira'),
      (5, 'Sexta-feira'),
      (6, 'Sábado')
    ) AS t(day_num, day_text)
  ),
  -- Pegar turnos do staff OU horário do salão
  available_hours_by_day AS (
    SELECT
      COALESCE(ss.weekday, sh.day_of_week) as weekday,
      COUNT(DISTINCT COALESCE(ss.staff_id, s.id)) as staff_count,
      SUM(
        EXTRACT(EPOCH FROM (
          COALESCE(ss.end_time, sh.close_time) - 
          COALESCE(ss.start_time, sh.open_time)
        )) / 3600
      ) as total_hours
    FROM staff s
    LEFT JOIN staff_shifts ss ON ss.staff_id = s.id AND ss.user_id = p_user_id
    LEFT JOIN salon_hours sh ON sh.user_id = p_user_id 
      AND sh.day_of_week = EXTRACT(DOW FROM p_start_date + (generate_series(0, 6) * INTERVAL '1 day'))::integer
    WHERE s.user_id = p_user_id
      AND s.ativo = true
      AND (ss.weekday IS NOT NULL OR sh.day_of_week IS NOT NULL)
    GROUP BY COALESCE(ss.weekday, sh.day_of_week)
  ),
  -- Calcular horas ocupadas por appointments
  booked_by_day AS (
    SELECT
      EXTRACT(DOW FROM a.date)::integer as weekday,
      COUNT(*) as appointment_count,
      SUM(COALESCE(a.duration, 60) / 60.0) as booked_hours
    FROM appointments a
    WHERE a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status IN ('confirmado', 'concluido', 'pendente')
    GROUP BY EXTRACT(DOW FROM a.date)::integer
  )
  SELECT
    dn.day_num,
    dn.day_text,
    COALESCE(ah.total_hours, 0) as available_hours,
    COALESCE(bb.booked_hours, 0) as booked_hours,
    CASE 
      WHEN COALESCE(ah.total_hours, 0) > 0 
      THEN (COALESCE(bb.booked_hours, 0) / ah.total_hours * 100)
      ELSE 0 
    END as occupancy_rate,
    COALESCE(bb.appointment_count, 0) as appointment_count
  FROM day_names dn
  LEFT JOIN available_hours_by_day ah ON ah.weekday = dn.day_num
  LEFT JOIN booked_by_day bb ON bb.weekday = dn.day_num
  ORDER BY dn.day_num;
END;
$$ LANGUAGE plpgsql STABLE;

-- =====================================================
-- 2. get_staff_performance
-- Performance por profissional
-- =====================================================
CREATE OR REPLACE FUNCTION get_staff_performance(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE (
  staff_id uuid,
  staff_name text,
  total_revenue numeric,
  appointment_count bigint,
  avg_ticket numeric,
  occupancy_rate numeric
) AS $$
BEGIN
  RETURN QUERY
  WITH staff_available_hours AS (
    SELECT
      s.id as staff_id,
      s.nome as staff_name,
      -- Se tem turnos, usa turnos. Senão, usa salon_hours
      COALESCE(
        SUM(EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 3600),
        (SELECT SUM(EXTRACT(EPOCH FROM (close_time - open_time)) / 3600) 
         FROM salon_hours 
         WHERE user_id = p_user_id)
      ) as available_hours
    FROM staff s
    LEFT JOIN staff_shifts ss ON ss.staff_id = s.id AND ss.user_id = p_user_id
    WHERE s.user_id = p_user_id
      AND s.ativo = true
    GROUP BY s.id, s.nome
  ),
  staff_stats AS (
    SELECT
      a.professional_id,
      COUNT(*) as appt_count,
      SUM(COALESCE(a.total_price, 0)) as total_rev,
      SUM(COALESCE(a.duration, 60) / 60.0) as booked_hours
    FROM appointments a
    WHERE a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status IN ('confirmado', 'concluido', 'pendente')
      AND a.professional_id IS NOT NULL
    GROUP BY a.professional_id
  )
  SELECT
    sah.staff_id,
    sah.staff_name,
    COALESCE(ss.total_rev, 0) as total_revenue,
    COALESCE(ss.appt_count, 0) as appointment_count,
    CASE 
      WHEN COALESCE(ss.appt_count, 0) > 0 
      THEN COALESCE(ss.total_rev, 0) / ss.appt_count
      ELSE 0 
    END as avg_ticket,
    CASE 
      WHEN COALESCE(sah.available_hours, 0) > 0 
      THEN (COALESCE(ss.booked_hours, 0) / sah.available_hours * 100)
      ELSE 0 
    END as occupancy_rate
  FROM staff_available_hours sah
  LEFT JOIN staff_stats ss ON ss.professional_id = sah.staff_id
  ORDER BY total_revenue DESC;
END;
$$ LANGUAGE plpgsql STABLE;

-- =====================================================
-- VERIFICAR SE salon_hours EXISTE E TEM DADOS
-- =====================================================
SELECT 
  'salon_hours: dados' as info,
  COUNT(*) as total_registros,
  COUNT(DISTINCT user_id) as usuarios,
  COUNT(DISTINCT day_of_week) as dias_configurados
FROM salon_hours;

-- Ver amostra
SELECT 
  'salon_hours: amostra' as info,
  day_of_week,
  open_time,
  close_time,
  is_closed
FROM salon_hours
ORDER BY day_of_week
LIMIT 7;
