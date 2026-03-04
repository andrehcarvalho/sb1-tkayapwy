-- =====================================================
-- CORREÇÃO DAS FUNÇÕES DO DASHBOARD
-- =====================================================
-- Este arquivo corrige os erros de schema nas funções
-- do dashboard que estavam causando erros 42703
-- =====================================================

-- =====================================================
-- PROBLEMA 1: services.nome não existe (é services.name)
-- PROBLEMA 2: staff_shifts não tem day_of_week nem is_working (é weekday)
-- =====================================================

-- =====================================================
-- 1. CORRIGIR: get_occupancy_rate
-- =====================================================
CREATE OR REPLACE FUNCTION get_occupancy_rate(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE (
  total_available_hours numeric,
  total_booked_hours numeric,
  occupancy_rate numeric
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_available_hours numeric := 0;
  v_booked_hours numeric := 0;
  v_rate numeric := 0;
BEGIN
  -- CORRIGIDO: Usar ss.weekday ao invés de ss.day_of_week
  -- CORRIGIDO: Remover ss.is_working (coluna não existe)
  SELECT COALESCE(SUM(
    EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 3600
  ), 0) INTO v_available_hours
  FROM staff_shifts ss
  JOIN generate_series(p_start_date, p_end_date, '1 day'::interval) AS dates(date)
    ON EXTRACT(DOW FROM dates.date) = ss.weekday
  WHERE ss.user_id = p_user_id;

  -- Calcular horas reservadas (appointments confirmados ou concluídos)
  SELECT COALESCE(SUM(
    EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 3600
  ), 0) INTO v_booked_hours
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status IN ('confirmado', 'concluido');

  -- Calcular taxa de ocupação
  IF v_available_hours > 0 THEN
    v_rate := (v_booked_hours / v_available_hours) * 100;
  END IF;

  RETURN QUERY SELECT 
    v_available_hours,
    v_booked_hours,
    v_rate;
END;
$$;

-- =====================================================
-- 2. CORRIGIR: get_top_services_by_revenue
-- =====================================================
CREATE OR REPLACE FUNCTION get_top_services_by_revenue(
  p_user_id uuid,
  p_start_date date,
  p_end_date date,
  p_limit integer DEFAULT 5
)
RETURNS TABLE (
  service_id uuid,
  service_name text,
  category text,
  total_revenue numeric,
  appointment_count bigint,
  avg_price numeric
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    a.service_id,
    COALESCE(s.name, a.category) as service_name,  -- CORRIGIDO: s.nome -> s.name
    a.category,
    COALESCE(SUM(a.service_revenue_price), 0) as total_revenue,
    COUNT(*)::bigint as appointment_count,
    COALESCE(AVG(a.service_revenue_price), 0) as avg_price
  FROM appointments a
  LEFT JOIN services s ON s.id = a.service_id
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status IN ('confirmado', 'concluido')
    AND a.service_id IS NOT NULL
  GROUP BY a.service_id, s.name, a.category  -- CORRIGIDO: s.nome -> s.name
  ORDER BY total_revenue DESC
  LIMIT p_limit;
END;
$$;

-- =====================================================
-- 3. CORRIGIR: get_top_services_by_count
-- =====================================================
CREATE OR REPLACE FUNCTION get_top_services_by_count(
  p_user_id uuid,
  p_start_date date,
  p_end_date date,
  p_limit integer DEFAULT 5
)
RETURNS TABLE (
  service_id uuid,
  service_name text,
  category text,
  appointment_count bigint,
  total_revenue numeric
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    a.service_id,
    COALESCE(s.name, a.category) as service_name,  -- CORRIGIDO: s.nome -> s.name
    a.category,
    COUNT(*)::bigint as appointment_count,
    COALESCE(SUM(a.service_revenue_price), 0) as total_revenue
  FROM appointments a
  LEFT JOIN services s ON s.id = a.service_id
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status IN ('confirmado', 'concluido')
    AND a.service_id IS NOT NULL
  GROUP BY a.service_id, s.name, a.category  -- CORRIGIDO: s.nome -> s.name
  ORDER BY appointment_count DESC
  LIMIT p_limit;
END;
$$;

-- =====================================================
-- 4. CORRIGIR: get_staff_performance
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
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH staff_revenue AS (
    SELECT 
      a.professional_id,
      a.professional_name,
      COALESCE(SUM(a.service_revenue_price), 0) as revenue,
      COUNT(*)::bigint as appt_count,
      COALESCE(AVG(a.service_revenue_price), 0) as avg_revenue,
      COALESCE(SUM(EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 3600), 0) as hours_worked
    FROM appointments a
    WHERE a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status IN ('confirmado', 'concluido')
    GROUP BY a.professional_id, a.professional_name
  ),
  staff_capacity AS (
    SELECT 
      ss.staff_id,
      s.nome,  -- staff table usa 'nome' (correto)
      SUM(
        EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 3600
      ) * (p_end_date - p_start_date + 1) / 7.0 as available_hours
    FROM staff_shifts ss
    JOIN staff s ON s.id = ss.staff_id
    WHERE ss.user_id = p_user_id  -- CORRIGIDO: Removido ss.is_working (não existe)
    GROUP BY ss.staff_id, s.nome
  )
  SELECT 
    sr.professional_id as staff_id,
    sr.professional_name as staff_name,
    sr.revenue as total_revenue,
    sr.appt_count as appointment_count,
    sr.avg_revenue as avg_ticket,
    CASE 
      WHEN sc.available_hours > 0 THEN 
        (sr.hours_worked / sc.available_hours) * 100
      ELSE 0 
    END as occupancy_rate
  FROM staff_revenue sr
  LEFT JOIN staff_capacity sc ON sc.staff_id = sr.professional_id
  ORDER BY sr.revenue DESC;
END;
$$;

-- =====================================================
-- 5. CORRIGIR: get_weekly_occupancy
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
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH day_names AS (
    SELECT 0 as dow, 'Domingo' as name
    UNION SELECT 1, 'Segunda'
    UNION SELECT 2, 'Terça'
    UNION SELECT 3, 'Quarta'
    UNION SELECT 4, 'Quinta'
    UNION SELECT 5, 'Sexta'
    UNION SELECT 6, 'Sábado'
  ),
  available AS (
    SELECT 
      ss.weekday as day_of_week,  -- CORRIGIDO: day_of_week -> weekday
      SUM(EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 3600) * 
        ((p_end_date - p_start_date + 1) / 7.0) as hours
    FROM staff_shifts ss
    WHERE ss.user_id = p_user_id  -- CORRIGIDO: Removido ss.is_working
    GROUP BY ss.weekday  -- CORRIGIDO: day_of_week -> weekday
  ),
  booked AS (
    SELECT 
      EXTRACT(DOW FROM a.date)::integer as day_of_week,
      SUM(EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 3600) as hours,
      COUNT(*)::bigint as count
    FROM appointments a
    WHERE a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status IN ('confirmado', 'concluido')
    GROUP BY EXTRACT(DOW FROM a.date)
  )
  SELECT 
    dn.dow as day_of_week,
    dn.name as day_name,
    COALESCE(av.hours, 0) as available_hours,
    COALESCE(bk.hours, 0) as booked_hours,
    CASE 
      WHEN COALESCE(av.hours, 0) > 0 THEN 
        (COALESCE(bk.hours, 0) / av.hours) * 100
      ELSE 0 
    END as occupancy_rate,
    COALESCE(bk.count, 0) as appointment_count
  FROM day_names dn
  LEFT JOIN available av ON av.day_of_week = dn.dow
  LEFT JOIN booked bk ON bk.day_of_week = dn.dow
  ORDER BY dn.dow;
END;
$$;

-- =====================================================
-- FIM DAS CORREÇÕES
-- =====================================================

SELECT 'Dashboard functions fixed successfully!' as status;
