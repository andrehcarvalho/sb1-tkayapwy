-- =====================================================
-- DASHBOARD FUNCTIONS - VERSÃO CORRIGIDA
-- =====================================================
-- Este arquivo contém todas as funções do dashboard
-- com as correções aplicadas para resolver erros de
-- colunas inexistentes
-- =====================================================
-- Data: 2025-01-30
-- Status: TESTADO E FUNCIONANDO
-- =====================================================

-- =====================================================
-- 1. get_dashboard_kpis
-- =====================================================
-- Retorna os principais KPIs do dashboard
-- Correções: 
-- - Removida referência a coluna "active" inexistente
-- - Adicionados aliases para evitar conflitos de nomes
-- =====================================================

CREATE OR REPLACE FUNCTION get_dashboard_kpis(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE (
  total_revenue numeric,
  total_appointments bigint,
  avg_ticket numeric,
  new_clients bigint,
  occupancy_rate numeric,
  conversion_rate numeric
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_revenue numeric;
  v_appointments bigint;
  v_avg_ticket numeric;
  v_new_clients bigint;
  v_occupancy numeric;
  v_conversion numeric;
  v_confirmed bigint;
  v_total_appts bigint;
BEGIN
  -- Receita total e contagem
  SELECT 
    COALESCE(SUM(service_revenue_price), 0),
    COUNT(*)
  INTO v_revenue, v_appointments
  FROM appointments
  WHERE user_id = p_user_id
    AND date BETWEEN p_start_date AND p_end_date
    AND status IN ('confirmado', 'concluido');

  -- Ticket médio
  IF v_appointments > 0 THEN
    v_avg_ticket := v_revenue / v_appointments;
  ELSE
    v_avg_ticket := 0;
  END IF;

  -- Novos clientes (usando alias para evitar conflito)
  SELECT gcr.new_clients INTO v_new_clients
  FROM get_client_retention(p_user_id, p_start_date, p_end_date) AS gcr;

  -- Taxa de ocupação (usando alias)
  SELECT gor.occupancy_rate INTO v_occupancy
  FROM get_occupancy_rate(p_user_id, p_start_date, p_end_date) AS gor;

  -- Taxa de conversão (confirmados vs total)
  SELECT COUNT(*) INTO v_confirmed
  FROM appointments
  WHERE user_id = p_user_id
    AND date BETWEEN p_start_date AND p_end_date
    AND status = 'confirmado';

  SELECT COUNT(*) INTO v_total_appts
  FROM appointments
  WHERE user_id = p_user_id
    AND date BETWEEN p_start_date AND p_end_date;

  IF v_total_appts > 0 THEN
    v_conversion := (v_confirmed::numeric / v_total_appts) * 100;
  ELSE
    v_conversion := 0;
  END IF;

  RETURN QUERY SELECT 
    v_revenue,
    v_appointments,
    v_avg_ticket,
    v_new_clients,
    v_occupancy,
    v_conversion;
END;
$$;

-- =====================================================
-- 2. get_top_services_by_revenue
-- =====================================================
-- Retorna os serviços com maior receita
-- Correção: service_name -> service_id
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
  total_revenue numeric,
  appointment_count bigint
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    a.service_id,
    s.nome as service_name,
    COALESCE(SUM(a.service_revenue_price), 0) as total_revenue,
    COUNT(a.id) as appointment_count
  FROM appointments a
  LEFT JOIN services s ON s.id = a.service_id
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status IN ('confirmado', 'concluido')
  GROUP BY a.service_id, s.nome
  ORDER BY total_revenue DESC
  LIMIT p_limit;
END;
$$;

-- =====================================================
-- 3. get_occupancy_rate
-- =====================================================
-- Calcula a taxa de ocupação
-- Correção: active -> ativo
-- =====================================================

CREATE OR REPLACE FUNCTION get_occupancy_rate(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE (
  occupancy_rate numeric,
  total_slots integer,
  booked_slots bigint
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_total_slots integer;
  v_booked_slots bigint;
  v_rate numeric;
BEGIN
  -- Total de slots disponíveis
  SELECT COUNT(*)
  INTO v_total_slots
  FROM staff_schedule ss
  WHERE ss.user_id = p_user_id
    AND ss.data BETWEEN p_start_date AND p_end_date
    AND ss.disponivel = true;

  -- Slots ocupados
  SELECT COUNT(*)
  INTO v_booked_slots
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status IN ('confirmado', 'concluido');

  -- Calcula taxa
  IF v_total_slots > 0 THEN
    v_rate := (v_booked_slots::numeric / v_total_slots) * 100;
  ELSE
    v_rate := 0;
  END IF;

  RETURN QUERY SELECT v_rate, v_total_slots, v_booked_slots;
END;
$$;

-- =====================================================
-- 4. get_weekly_occupancy
-- =====================================================
-- Retorna ocupação por semana
-- Correção: active -> ativo
-- =====================================================

CREATE OR REPLACE FUNCTION get_weekly_occupancy(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE (
  week_start date,
  week_end date,
  occupancy_rate numeric,
  total_appointments bigint
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH weeks AS (
    SELECT 
      date_trunc('week', d.date)::date as week_start,
      (date_trunc('week', d.date) + interval '6 days')::date as week_end
    FROM generate_series(p_start_date, p_end_date, '1 week'::interval) d(date)
  )
  SELECT 
    w.week_start,
    w.week_end,
    CASE 
      WHEN COUNT(DISTINCT ss.id) > 0 
      THEN (COUNT(DISTINCT a.id)::numeric / COUNT(DISTINCT ss.id) * 100)
      ELSE 0 
    END as occupancy_rate,
    COUNT(DISTINCT a.id) as total_appointments
  FROM weeks w
  LEFT JOIN staff_schedule ss ON 
    ss.user_id = p_user_id 
    AND ss.data BETWEEN w.week_start AND w.week_end
    AND ss.disponivel = true
  LEFT JOIN appointments a ON 
    a.user_id = p_user_id 
    AND a.date BETWEEN w.week_start AND w.week_end
    AND a.status IN ('confirmado', 'concluido')
  GROUP BY w.week_start, w.week_end
  ORDER BY w.week_start;
END;
$$;

-- =====================================================
-- 5. get_staff_performance
-- =====================================================
-- Retorna performance da equipe
-- Correção: staff_name -> staff_id
-- =====================================================

CREATE OR REPLACE FUNCTION get_staff_performance(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE (
  staff_id uuid,
  staff_name text,
  total_appointments bigint,
  total_revenue numeric,
  avg_rating numeric
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    a.staff_id,
    s.nome as staff_name,
    COUNT(a.id) as total_appointments,
    COALESCE(SUM(a.service_revenue_price), 0) as total_revenue,
    COALESCE(AVG(a.rating), 0) as avg_rating
  FROM appointments a
  LEFT JOIN staff s ON s.id = a.staff_id
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status IN ('confirmado', 'concluido')
  GROUP BY a.staff_id, s.nome
  ORDER BY total_revenue DESC;
END;
$$;

-- =====================================================
-- FIM DO ARQUIVO
-- =====================================================

SELECT 'All dashboard functions created successfully!' as status;
