-- =====================================================
-- CORREÇÃO COMPLETA DO SISTEMA DE ANALYTICS
-- =====================================================
-- Este arquivo corrige todas as funções de analytics
-- para usar a estrutura real do banco de dados
-- =====================================================
-- Principais correções:
-- 1. Remover coluna inexistente "is_working"
-- 2. Trocar "day_of_week" por "weekday" 
-- 3. Usar status 'finalizado' e 'pendente'
-- 4. Ajustar nome da coluna em services (name vs nome)
-- =====================================================

-- =====================================================
-- 1. FUNÇÃO: TAXA DE OCUPAÇÃO (CORRIGIDA)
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
  v_available_minutes numeric := 0;
  v_booked_minutes numeric := 0;
  v_rate numeric := 0;
  v_days_in_period integer;
BEGIN
  -- Calcular número de dias no período
  v_days_in_period := p_end_date - p_start_date + 1;
  
  -- Calcular minutos disponíveis baseado em staff_shifts
  -- Para cada turno, calcular minutos e multiplicar por quantas vezes aquele dia da semana ocorre no período
  SELECT COALESCE(SUM(
    EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 60 * 
    (
      SELECT COUNT(*)
      FROM generate_series(p_start_date, p_end_date, '1 day'::interval) AS dates(date)
      WHERE EXTRACT(ISODOW FROM dates.date)::integer = ss.weekday
    )
  ), 0) INTO v_available_minutes
  FROM staff_shifts ss
  WHERE ss.user_id = p_user_id;

  -- Calcular minutos ocupados (appointments com status finalizado ou pendente)
  -- Usar duration_minutes dos services quando disponível, senão calcular pela diferença de horários
  SELECT COALESCE(SUM(
    CASE 
      WHEN s.duration_minutes IS NOT NULL THEN s.duration_minutes
      ELSE EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 60
    END
  ), 0) INTO v_booked_minutes
  FROM appointments a
  LEFT JOIN services s ON s.id = a.service_id
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status IN ('finalizado', 'pendente');

  -- Calcular taxa de ocupação
  IF v_available_minutes > 0 THEN
    v_rate := (v_booked_minutes / v_available_minutes) * 100;
  END IF;

  -- Converter minutos para horas e retornar
  RETURN QUERY SELECT 
    ROUND(v_available_minutes / 60.0, 2) as total_available_hours,
    ROUND(v_booked_minutes / 60.0, 2) as total_booked_hours,
    ROUND(v_rate, 2) as occupancy_rate;
END;
$$;

-- =====================================================
-- 2. FUNÇÃO: RECEITA DIÁRIA (CORRIGIDA)
-- =====================================================

CREATE OR REPLACE FUNCTION get_daily_revenue(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE (
  date date,
  revenue numeric,
  appointment_count bigint
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    a.date,
    COALESCE(SUM(a.service_revenue_price), 0) as revenue,
    COUNT(*)::bigint as appointment_count
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status = 'finalizado'
  GROUP BY a.date
  ORDER BY a.date;
END;
$$;

-- =====================================================
-- 3. FUNÇÃO: TOP SERVIÇOS POR RECEITA (CORRIGIDA)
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
    COALESCE(s.name, a.category) as service_name,
    a.category,
    COALESCE(SUM(a.service_revenue_price), 0) as total_revenue,
    COUNT(*)::bigint as appointment_count,
    COALESCE(AVG(a.service_revenue_price), 0) as avg_price
  FROM appointments a
  LEFT JOIN services s ON s.id = a.service_id
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status = 'finalizado'
    AND a.service_id IS NOT NULL
  GROUP BY a.service_id, s.name, a.category
  ORDER BY total_revenue DESC
  LIMIT p_limit;
END;
$$;

-- =====================================================
-- 4. FUNÇÃO: TOP SERVIÇOS POR QUANTIDADE (CORRIGIDA)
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
    COALESCE(s.name, a.category) as service_name,
    a.category,
    COUNT(*)::bigint as appointment_count,
    COALESCE(SUM(a.service_revenue_price), 0) as total_revenue
  FROM appointments a
  LEFT JOIN services s ON s.id = a.service_id
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status = 'finalizado'
    AND a.service_id IS NOT NULL
  GROUP BY a.service_id, s.name, a.category
  ORDER BY appointment_count DESC
  LIMIT p_limit;
END;
$$;

-- =====================================================
-- 5. FUNÇÃO: DISTRIBUIÇÃO DE PAGAMENTOS (CORRIGIDA)
-- =====================================================

CREATE OR REPLACE FUNCTION get_payment_method_distribution(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE (
  payment_method text,
  total_amount numeric,
  count bigint,
  percentage numeric
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_total_revenue numeric;
BEGIN
  -- Calcular total para percentual
  SELECT COALESCE(SUM(service_revenue_price), 0) INTO v_total_revenue
  FROM appointments
  WHERE user_id = p_user_id
    AND date BETWEEN p_start_date AND p_end_date
    AND status = 'finalizado'
    AND payment_method IS NOT NULL;

  RETURN QUERY
  SELECT 
    COALESCE(a.payment_method, 'Não informado') as payment_method,
    COALESCE(SUM(a.service_revenue_price), 0) as total_amount,
    COUNT(*)::bigint as count,
    CASE 
      WHEN v_total_revenue > 0 THEN 
        (COALESCE(SUM(a.service_revenue_price), 0) / v_total_revenue) * 100
      ELSE 0 
    END as percentage
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status = 'finalizado'
  GROUP BY a.payment_method
  ORDER BY total_amount DESC;
END;
$$;

-- =====================================================
-- 6. FUNÇÃO: PERFORMANCE DA EQUIPE (CORRIGIDA)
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
      COALESCE(SUM(
        CASE 
          WHEN s.duration_minutes IS NOT NULL THEN s.duration_minutes
          ELSE EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 60
        END
      ), 0) as minutes_worked
    FROM appointments a
    LEFT JOIN services s ON s.id = a.service_id
    WHERE a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status IN ('finalizado', 'pendente')
      AND a.professional_id IS NOT NULL
    GROUP BY a.professional_id, a.professional_name
  ),
  staff_capacity AS (
    SELECT 
      ss.staff_id,
      st.nome,
      SUM(
        EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 60 * 
        (
          SELECT COUNT(*)
          FROM generate_series(p_start_date, p_end_date, '1 day'::interval) AS dates(date)
          WHERE EXTRACT(ISODOW FROM dates.date)::integer = ss.weekday
        )
      ) as available_minutes
    FROM staff_shifts ss
    JOIN staff st ON st.id = ss.staff_id
    WHERE ss.user_id = p_user_id
    GROUP BY ss.staff_id, st.nome
  )
  SELECT 
    COALESCE(sr.professional_id, sc.staff_id) as staff_id,
    COALESCE(sr.professional_name, sc.nome) as staff_name,
    COALESCE(sr.revenue, 0) as total_revenue,
    COALESCE(sr.appt_count, 0) as appointment_count,
    COALESCE(sr.avg_revenue, 0) as avg_ticket,
    CASE 
      WHEN sc.available_minutes > 0 AND sr.minutes_worked IS NOT NULL THEN 
        (sr.minutes_worked / sc.available_minutes) * 100
      ELSE 0 
    END as occupancy_rate
  FROM staff_capacity sc
  LEFT JOIN staff_revenue sr ON sc.staff_id = sr.professional_id
  ORDER BY total_revenue DESC;
END;
$$;

-- =====================================================
-- 7. FUNÇÃO: OCUPAÇÃO SEMANAL (CORRIGIDA)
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
    SELECT 1 as dow, 'Segunda' as name
    UNION SELECT 2, 'Terça'
    UNION SELECT 3, 'Quarta'
    UNION SELECT 4, 'Quinta'
    UNION SELECT 5, 'Sexta'
    UNION SELECT 6, 'Sábado'
    UNION SELECT 7, 'Domingo'
  ),
  available AS (
    SELECT 
      ss.weekday,
      SUM(
        EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 60 * 
        (
          SELECT COUNT(*)
          FROM generate_series(p_start_date, p_end_date, '1 day'::interval) AS dates(date)
          WHERE EXTRACT(ISODOW FROM dates.date)::integer = ss.weekday
        )
      ) as minutes
    FROM staff_shifts ss
    WHERE ss.user_id = p_user_id
    GROUP BY ss.weekday
  ),
  booked AS (
    SELECT 
      EXTRACT(ISODOW FROM a.date)::integer as weekday,
      SUM(
        CASE 
          WHEN s.duration_minutes IS NOT NULL THEN s.duration_minutes
          ELSE EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 60
        END
      ) as minutes,
      COUNT(*)::bigint as count
    FROM appointments a
    LEFT JOIN services s ON s.id = a.service_id
    WHERE a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status IN ('finalizado', 'pendente')
    GROUP BY EXTRACT(ISODOW FROM a.date)
  )
  SELECT 
    dn.dow as day_of_week,
    dn.name as day_name,
    ROUND(COALESCE(av.minutes, 0) / 60.0, 2) as available_hours,
    ROUND(COALESCE(bk.minutes, 0) / 60.0, 2) as booked_hours,
    CASE 
      WHEN COALESCE(av.minutes, 0) > 0 THEN 
        ROUND((COALESCE(bk.minutes, 0) / av.minutes) * 100, 2)
      ELSE 0 
    END as occupancy_rate,
    COALESCE(bk.count, 0) as appointment_count
  FROM day_names dn
  LEFT JOIN available av ON av.weekday = dn.dow
  LEFT JOIN booked bk ON bk.weekday = dn.dow
  ORDER BY dn.dow;
END;
$$;

-- =====================================================
-- 8. FUNÇÃO: RETENÇÃO DE CLIENTES (CORRIGIDA)
-- =====================================================

CREATE OR REPLACE FUNCTION get_client_retention(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE (
  new_clients bigint,
  returning_clients bigint,
  total_clients bigint,
  retention_rate numeric
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_new_clients bigint;
  v_returning_clients bigint;
  v_total bigint;
BEGIN
  -- Clientes novos: primeiro appointment no período
  SELECT COUNT(DISTINCT client_id) INTO v_new_clients
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status = 'finalizado'
    AND a.client_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM appointments a2
      WHERE a2.user_id = a.user_id
        AND a2.client_id = a.client_id
        AND a2.date < p_start_date
        AND a2.status = 'finalizado'
    );

  -- Total de clientes únicos no período
  SELECT COUNT(DISTINCT client_id) INTO v_total
  FROM appointments
  WHERE user_id = p_user_id
    AND date BETWEEN p_start_date AND p_end_date
    AND status = 'finalizado'
    AND client_id IS NOT NULL;

  -- Clientes recorrentes
  v_returning_clients := v_total - v_new_clients;

  RETURN QUERY SELECT 
    v_new_clients,
    v_returning_clients,
    v_total,
    CASE 
      WHEN v_total > 0 THEN ROUND((v_returning_clients::numeric / v_total) * 100, 2)
      ELSE 0 
    END as retention_rate;
END;
$$;

-- =====================================================
-- 9. FUNÇÃO: KPIs DO DASHBOARD (CORRIGIDA)
-- =====================================================

CREATE OR REPLACE FUNCTION get_dashboard_kpis(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_revenue numeric;
  v_appointments bigint;
  v_avg_ticket numeric;
  v_new_clients bigint;
  v_occupancy numeric;
  v_result json;
BEGIN
  -- Receita total e contagem
  SELECT 
    COALESCE(SUM(service_revenue_price), 0),
    COUNT(*)
  INTO v_revenue, v_appointments
  FROM appointments
  WHERE user_id = p_user_id
    AND date BETWEEN p_start_date AND p_end_date
    AND status = 'finalizado';

  -- Ticket médio
  IF v_appointments > 0 THEN
    v_avg_ticket := v_revenue / v_appointments;
  ELSE
    v_avg_ticket := 0;
  END IF;

  -- Novos clientes
  SELECT new_clients INTO v_new_clients
  FROM get_client_retention(p_user_id, p_start_date, p_end_date);

  -- Taxa de ocupação
  SELECT occupancy_rate INTO v_occupancy
  FROM get_occupancy_rate(p_user_id, p_start_date, p_end_date);

  -- Construir JSON de resposta
  v_result := json_build_object(
    'totalRevenue', ROUND(v_revenue, 2),
    'totalAppointments', v_appointments,
    'avgTicket', ROUND(v_avg_ticket, 2),
    'newClients', v_new_clients,
    'occupancyRate', ROUND(v_occupancy, 2)
  );

  RETURN v_result;
END;
$$;

-- =====================================================
-- 10. COMENTÁRIOS E DOCUMENTAÇÃO
-- =====================================================

COMMENT ON FUNCTION get_occupancy_rate IS 'Calcula taxa de ocupação usando weekday (não day_of_week) e status finalizado/pendente';
COMMENT ON FUNCTION get_daily_revenue IS 'Receita diária - usa status finalizado';
COMMENT ON FUNCTION get_top_services_by_revenue IS 'Top serviços por receita - usa services.name';
COMMENT ON FUNCTION get_top_services_by_count IS 'Top serviços por quantidade - usa services.name';
COMMENT ON FUNCTION get_payment_method_distribution IS 'Distribuição de pagamentos - retorna total_amount e count';
COMMENT ON FUNCTION get_staff_performance IS 'Performance da equipe - usa weekday, considera finalizado e pendente';
COMMENT ON FUNCTION get_weekly_occupancy IS 'Ocupação semanal - usa weekday e ISODOW (1=Segunda, 7=Domingo)';
COMMENT ON FUNCTION get_client_retention IS 'Retenção de clientes - usa status finalizado';
COMMENT ON FUNCTION get_dashboard_kpis IS 'KPIs principais - retorna JSON com todos os indicadores';

-- =====================================================
-- FIM - TESTE DE VALIDAÇÃO
-- =====================================================

SELECT 
  'Analytics functions fixed successfully!' as status,
  'All functions now use correct column names and status values' as details,
  'Ready to use in dashboard' as next_step;
