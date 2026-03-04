/*
  # Fix Dashboard Functions - Correct Status and Schema

  This migration recreates all dashboard functions with:
  1. Correct status values ('finalizado' instead of 'concluido')
  2. Proper JOINs with services table for duration_minutes
  3. Proper JOINs with staff table for nome
  4. Correct staff_shifts schema (weekday, not day_of_week)
  5. Correct occupancy calculation based on time

  Functions updated:
  - get_dashboard_kpis
  - get_daily_revenue
  - get_top_services_by_revenue
  - get_top_services_by_count
  - get_payment_method_distribution
  - get_staff_performance
  - get_weekly_occupancy
*/

-- Drop existing functions
DROP FUNCTION IF EXISTS get_dashboard_kpis(uuid, date, date);
DROP FUNCTION IF EXISTS get_daily_revenue(uuid, date, date);
DROP FUNCTION IF EXISTS get_top_services_by_revenue(uuid, date, date, integer);
DROP FUNCTION IF EXISTS get_top_services_by_count(uuid, date, date, integer);
DROP FUNCTION IF EXISTS get_payment_method_distribution(uuid, date, date);
DROP FUNCTION IF EXISTS get_staff_performance(uuid, date, date);
DROP FUNCTION IF EXISTS get_weekly_occupancy(uuid, date, date);

-- =====================================================
-- 1. get_dashboard_kpis
-- =====================================================
CREATE OR REPLACE FUNCTION get_dashboard_kpis(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result json;
  v_total_revenue numeric;
  v_total_appointments integer;
  v_new_clients integer;
  v_avg_ticket numeric;
  v_occupancy_rate numeric;
  v_total_available_minutes numeric;
  v_total_occupied_minutes numeric;
BEGIN
  -- Total Revenue (only 'finalizado')
  SELECT COALESCE(SUM(service_revenue_price), 0)
  INTO v_total_revenue
  FROM appointments
  WHERE user_id = p_user_id
    AND date BETWEEN p_start_date AND p_end_date
    AND status = 'finalizado';

  -- Total Appointments (only 'finalizado')
  SELECT COUNT(*)
  INTO v_total_appointments
  FROM appointments
  WHERE user_id = p_user_id
    AND date BETWEEN p_start_date AND p_end_date
    AND status = 'finalizado';

  -- New Clients (first appointment in the period)
  SELECT COUNT(DISTINCT client_id)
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

  -- Average Ticket
  IF v_total_appointments > 0 THEN
    v_avg_ticket := v_total_revenue / v_total_appointments;
  ELSE
    v_avg_ticket := 0;
  END IF;

  -- Occupancy Rate (based on time)
  -- Total available minutes from staff_shifts
  SELECT COALESCE(SUM(
    EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 60 *
    (p_end_date - p_start_date + 1) / 7.0
  ), 0)
  INTO v_total_available_minutes
  FROM staff_shifts ss
  WHERE ss.user_id = p_user_id;

  -- Total occupied minutes from appointments (finalizado + pendente)
  SELECT COALESCE(SUM(s.duration_minutes), 0)
  INTO v_total_occupied_minutes
  FROM appointments a
  JOIN services s ON a.service_id = s.id
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status IN ('finalizado', 'pendente');

  -- Calculate occupancy rate
  IF v_total_available_minutes > 0 THEN
    v_occupancy_rate := (v_total_occupied_minutes / v_total_available_minutes) * 100;
  ELSE
    v_occupancy_rate := 0;
  END IF;

  -- Build result JSON
  v_result := json_build_object(
    'totalRevenue', v_total_revenue,
    'totalAppointments', v_total_appointments,
    'newClients', v_new_clients,
    'avgTicket', v_avg_ticket,
    'occupancyRate', v_occupancy_rate
  );

  RETURN v_result;
END;
$$;

-- =====================================================
-- 2. get_daily_revenue
-- =====================================================
CREATE OR REPLACE FUNCTION get_daily_revenue(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE(date date, revenue numeric)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    a.date,
    COALESCE(SUM(a.service_revenue_price), 0) as revenue
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status = 'finalizado'
  GROUP BY a.date
  ORDER BY a.date;
END;
$$;

-- =====================================================
-- 3. get_top_services_by_revenue
-- =====================================================
CREATE OR REPLACE FUNCTION get_top_services_by_revenue(
  p_user_id uuid,
  p_start_date date,
  p_end_date date,
  p_limit integer DEFAULT 10
)
RETURNS TABLE(
  service_id uuid,
  service_name text,
  category text,
  total_revenue numeric,
  appointment_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    s.id as service_id,
    s.name as service_name,
    s.category,
    COALESCE(SUM(a.service_revenue_price), 0) as total_revenue,
    COUNT(a.id) as appointment_count
  FROM appointments a
  JOIN services s ON a.service_id = s.id
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status = 'finalizado'
  GROUP BY s.id, s.name, s.category
  ORDER BY total_revenue DESC
  LIMIT p_limit;
END;
$$;

-- =====================================================
-- 4. get_top_services_by_count
-- =====================================================
CREATE OR REPLACE FUNCTION get_top_services_by_count(
  p_user_id uuid,
  p_start_date date,
  p_end_date date,
  p_limit integer DEFAULT 10
)
RETURNS TABLE(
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
    s.id as service_id,
    s.name as service_name,
    s.category,
    COUNT(a.id) as appointment_count,
    COALESCE(SUM(a.service_revenue_price), 0) as total_revenue
  FROM appointments a
  JOIN services s ON a.service_id = s.id
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status = 'finalizado'
  GROUP BY s.id, s.name, s.category
  ORDER BY appointment_count DESC
  LIMIT p_limit;
END;
$$;

-- =====================================================
-- 5. get_payment_method_distribution
-- =====================================================
CREATE OR REPLACE FUNCTION get_payment_method_distribution(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE(
  payment_method text,
  total_amount numeric,
  percentage numeric,
  count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_total_revenue numeric;
BEGIN
  -- Get total revenue for percentage calculation
  SELECT COALESCE(SUM(service_revenue_price), 0)
  INTO v_total_revenue
  FROM appointments
  WHERE user_id = p_user_id
    AND date BETWEEN p_start_date AND p_end_date
    AND status = 'finalizado';

  RETURN QUERY
  SELECT
    COALESCE(a.payment_method, 'Não especificado') as payment_method,
    COALESCE(SUM(a.service_revenue_price), 0) as total_amount,
    CASE
      WHEN v_total_revenue > 0 THEN (COALESCE(SUM(a.service_revenue_price), 0) / v_total_revenue) * 100
      ELSE 0
    END as percentage,
    COUNT(a.id) as count
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status = 'finalizado'
  GROUP BY a.payment_method
  ORDER BY total_amount DESC;
END;
$$;

-- =====================================================
-- 6. get_staff_performance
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
    SELECT
      st.id as staff_id,
      st.nome as staff_name,
      COALESCE(SUM(a.service_revenue_price), 0) as total_revenue,
      COUNT(a.id) as appointment_count,
      CASE
        WHEN COUNT(a.id) > 0 THEN COALESCE(SUM(a.service_revenue_price), 0) / COUNT(a.id)
        ELSE 0
      END as avg_ticket
    FROM staff st
    LEFT JOIN appointments a ON a.professional_id = st.id
      AND a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status = 'finalizado'
    WHERE st.user_id = p_user_id
      AND st.ativo = true
    GROUP BY st.id, st.nome
  ),
  staff_occupancy AS (
    SELECT
      st.id as staff_id,
      -- Available minutes
      COALESCE(SUM(
        EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 60 *
        (p_end_date - p_start_date + 1) / 7.0
      ), 0) as available_minutes,
      -- Occupied minutes
      COALESCE(SUM(s.duration_minutes), 0) as occupied_minutes
    FROM staff st
    LEFT JOIN staff_shifts ss ON ss.staff_id = st.id
    LEFT JOIN appointments a ON a.professional_id = st.id
      AND a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status IN ('finalizado', 'pendente')
    LEFT JOIN services s ON a.service_id = s.id
    WHERE st.user_id = p_user_id
      AND st.ativo = true
    GROUP BY st.id
  )
  SELECT
    sr.staff_id,
    sr.staff_name,
    sr.total_revenue,
    sr.appointment_count,
    sr.avg_ticket,
    CASE
      WHEN so.available_minutes > 0 THEN (so.occupied_minutes / so.available_minutes) * 100
      ELSE 0
    END as occupancy_rate
  FROM staff_revenue sr
  LEFT JOIN staff_occupancy so ON sr.staff_id = so.staff_id
  ORDER BY sr.total_revenue DESC;
END;
$$;

-- =====================================================
-- 7. get_weekly_occupancy
-- =====================================================
CREATE OR REPLACE FUNCTION get_weekly_occupancy(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE(
  weekday integer,
  weekday_name text,
  occupancy_rate numeric,
  total_appointments bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH available_by_weekday AS (
    SELECT
      ss.weekday,
      SUM(EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 60) as available_minutes_per_week
    FROM staff_shifts ss
    WHERE ss.user_id = p_user_id
    GROUP BY ss.weekday
  ),
  occupied_by_weekday AS (
    SELECT
      EXTRACT(DOW FROM a.date)::integer as weekday,
      SUM(s.duration_minutes) as occupied_minutes,
      COUNT(a.id) as appointment_count
    FROM appointments a
    JOIN services s ON a.service_id = s.id
    WHERE a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status IN ('finalizado', 'pendente')
    GROUP BY EXTRACT(DOW FROM a.date)::integer
  )
  SELECT
    ab.weekday,
    CASE ab.weekday
      WHEN 0 THEN 'Domingo'
      WHEN 1 THEN 'Segunda'
      WHEN 2 THEN 'Terça'
      WHEN 3 THEN 'Quarta'
      WHEN 4 THEN 'Quinta'
      WHEN 5 THEN 'Sexta'
      WHEN 6 THEN 'Sábado'
    END as weekday_name,
    CASE
      WHEN ab.available_minutes_per_week > 0 THEN
        (COALESCE(ob.occupied_minutes, 0) / ab.available_minutes_per_week) * 100
      ELSE 0
    END as occupancy_rate,
    COALESCE(ob.appointment_count, 0) as total_appointments
  FROM available_by_weekday ab
  LEFT JOIN occupied_by_weekday ob ON ab.weekday = ob.weekday
  ORDER BY ab.weekday;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION get_dashboard_kpis(uuid, date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION get_daily_revenue(uuid, date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION get_top_services_by_revenue(uuid, date, date, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION get_top_services_by_count(uuid, date, date, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION get_payment_method_distribution(uuid, date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION get_staff_performance(uuid, date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION get_weekly_occupancy(uuid, date, date) TO authenticated;
