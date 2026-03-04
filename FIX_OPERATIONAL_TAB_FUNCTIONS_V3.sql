-- =====================================================
-- FUNÇÕES OPERACIONAIS - VERSÃO CORRIGIDA V3
-- Corrigido para usar start_time/end_time e service_revenue_price
-- =====================================================

DROP FUNCTION IF EXISTS get_weekly_occupancy(uuid, date, date);
DROP FUNCTION IF EXISTS get_staff_performance(uuid, date, date);

-- =====================================================
-- 1. get_weekly_occupancy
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
  -- Contar staff ativos
  active_staff_count AS (
    SELECT COUNT(*) as total_staff
    FROM staff
    WHERE user_id = p_user_id AND ativo = true
  ),
  -- Horas disponíveis por dia
  available_hours_by_day AS (
    SELECT
      dn.day_num as weekday,
      COALESCE(
        -- Se tem staff_shifts para este dia, usar
        (SELECT SUM(EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 3600)
         FROM staff_shifts ss
         WHERE ss.user_id = p_user_id
           AND ss.weekday = dn.day_num),
        -- Senão, usar salon_hours multiplicado pelo número de staff ativos
        (SELECT
          CASE
            WHEN sh.is_open = true AND sh.open_time IS NOT NULL AND sh.close_time IS NOT NULL
            THEN (EXTRACT(EPOCH FROM (sh.close_time - sh.open_time)) / 3600) * sc.total_staff
            ELSE 0
          END
         FROM salon_hours sh
         CROSS JOIN active_staff_count sc
         WHERE sh.user_id = p_user_id
           AND sh.weekday = dn.day_num
         LIMIT 1)
      ) as total_hours
    FROM day_names dn
  ),
  -- Horas ocupadas por appointments
  booked_by_day AS (
    SELECT
      EXTRACT(DOW FROM a.date)::integer as weekday,
      COUNT(*) as appointment_count,
      SUM(EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 3600) as booked_hours
    FROM appointments a
    WHERE a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status IN ('confirmado', 'concluido', 'pendente')
    GROUP BY EXTRACT(DOW FROM a.date)::integer
  )
  SELECT
    dn.day_num,
    dn.day_text,
    ROUND(COALESCE(ah.total_hours, 0)::numeric, 2) as available_hours,
    ROUND(COALESCE(bb.booked_hours, 0)::numeric, 2) as booked_hours,
    CASE
      WHEN COALESCE(ah.total_hours, 0) > 0
      THEN ROUND((COALESCE(bb.booked_hours, 0) / ah.total_hours * 100)::numeric, 2)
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
      COALESCE(
        -- Se tem staff_shifts, usar soma dos turnos
        (SELECT SUM(EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 3600)
         FROM staff_shifts ss
         WHERE ss.staff_id = s.id AND ss.user_id = p_user_id),
        -- Senão, usar soma do salon_hours (apenas dias abertos)
        (SELECT SUM(
           CASE
             WHEN sh.is_open = true AND sh.open_time IS NOT NULL AND sh.close_time IS NOT NULL
             THEN EXTRACT(EPOCH FROM (sh.close_time - sh.open_time)) / 3600
             ELSE 0
           END
         )
         FROM salon_hours sh
         WHERE sh.user_id = p_user_id)
      ) as available_hours
    FROM staff s
    WHERE s.user_id = p_user_id
      AND s.ativo = true
  ),
  staff_stats AS (
    SELECT
      a.professional_id,
      COUNT(*) as appt_count,
      SUM(COALESCE(a.service_revenue_price, 0)) as total_rev,
      SUM(EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 3600) as booked_hours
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
    ROUND(COALESCE(ss.total_rev, 0)::numeric, 2) as total_revenue,
    COALESCE(ss.appt_count, 0) as appointment_count,
    CASE
      WHEN COALESCE(ss.appt_count, 0) > 0
      THEN ROUND((COALESCE(ss.total_rev, 0) / ss.appt_count)::numeric, 2)
      ELSE 0
    END as avg_ticket,
    CASE
      WHEN COALESCE(sah.available_hours, 0) > 0
      THEN ROUND((COALESCE(ss.booked_hours, 0) / sah.available_hours * 100)::numeric, 2)
      ELSE 0
    END as occupancy_rate
  FROM staff_available_hours sah
  LEFT JOIN staff_stats ss ON ss.professional_id = sah.staff_id
  ORDER BY total_revenue DESC;
END;
$$ LANGUAGE plpgsql STABLE;

-- =====================================================
-- TESTAR AS FUNÇÕES
-- =====================================================

SELECT 'TESTE 1: get_weekly_occupancy' as info;

SELECT
  day_of_week,
  day_name,
  available_hours,
  booked_hours,
  occupancy_rate,
  appointment_count
FROM get_weekly_occupancy(
  (SELECT user_id FROM salon_hours LIMIT 1),
  (CURRENT_DATE - INTERVAL '30 days')::date,
  CURRENT_DATE
);

SELECT 'TESTE 2: get_staff_performance' as info;

SELECT
  staff_name,
  total_revenue,
  appointment_count,
  avg_ticket,
  occupancy_rate
FROM get_staff_performance(
  (SELECT user_id FROM salon_hours LIMIT 1),
  (CURRENT_DATE - INTERVAL '30 days')::date,
  CURRENT_DATE
)
LIMIT 5;
