-- =====================================================
-- DASHBOARD ANALYTICS - DATABASE SETUP
-- =====================================================
-- Este arquivo cria a estrutura necessária para o
-- dashboard de relatórios com sistema de metas
-- =====================================================

-- =====================================================
-- 1. TABELA DE METAS DO NEGÓCIO
-- =====================================================

CREATE TABLE IF NOT EXISTS business_goals (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  month date NOT NULL, -- Primeiro dia do mês (ex: 2025-01-01)
  revenue_goal numeric DEFAULT 0, -- Meta de receita mensal em R$
  appointment_goal integer DEFAULT 0, -- Meta de quantidade de agendamentos
  new_client_goal integer DEFAULT 0, -- Meta de novos clientes
  occupancy_goal numeric DEFAULT 75, -- Meta de taxa de ocupação em %
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, month) -- Uma meta por mês por usuário
);

-- Índices para performance
CREATE INDEX IF NOT EXISTS idx_business_goals_user_month 
  ON business_goals(user_id, month DESC);

-- RLS (Row Level Security)
ALTER TABLE business_goals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own goals"
  ON business_goals FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own goals"
  ON business_goals FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own goals"
  ON business_goals FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own goals"
  ON business_goals FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- =====================================================
-- 2. FUNÇÃO: OBTER TAXA DE OCUPAÇÃO
-- =====================================================
-- Calcula a taxa de ocupação da agenda para um período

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
  -- Calcular horas disponíveis baseado em staff_shifts
  -- Para cada dia no período, somar as horas de trabalho configuradas
  SELECT COALESCE(SUM(
    EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 3600
  ), 0) INTO v_available_hours
  FROM staff_shifts ss
  JOIN generate_series(p_start_date, p_end_date, '1 day'::interval) AS dates(date)
    ON EXTRACT(DOW FROM dates.date) = ss.day_of_week
  WHERE ss.user_id = p_user_id
    AND ss.is_working = true;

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
-- 3. FUNÇÃO: OBTER RECEITA POR DIA
-- =====================================================
-- Retorna receita diária para gráfico de tendência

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
    AND a.status IN ('confirmado', 'concluido')
  GROUP BY a.date
  ORDER BY a.date;
END;
$$;

-- =====================================================
-- 4. FUNÇÃO: TOP SERVIÇOS POR RECEITA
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
    COALESCE(s.nome, a.category) as service_name,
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
  GROUP BY a.service_id, s.nome, a.category
  ORDER BY total_revenue DESC
  LIMIT p_limit;
END;
$$;

-- =====================================================
-- 5. FUNÇÃO: TOP SERVIÇOS POR QUANTIDADE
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
    COALESCE(s.nome, a.category) as service_name,
    a.category,
    COUNT(*)::bigint as appointment_count,
    COALESCE(SUM(a.service_revenue_price), 0) as total_revenue
  FROM appointments a
  LEFT JOIN services s ON s.id = a.service_id
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status IN ('confirmado', 'concluido')
    AND a.service_id IS NOT NULL
  GROUP BY a.service_id, s.nome, a.category
  ORDER BY appointment_count DESC
  LIMIT p_limit;
END;
$$;

-- =====================================================
-- 6. FUNÇÃO: DISTRIBUIÇÃO POR MÉTODO DE PAGAMENTO
-- =====================================================

CREATE OR REPLACE FUNCTION get_payment_method_distribution(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE (
  payment_method text,
  total_revenue numeric,
  appointment_count bigint,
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
    AND status IN ('confirmado', 'concluido')
    AND payment_method IS NOT NULL;

  RETURN QUERY
  SELECT 
    COALESCE(a.payment_method, 'Não informado') as payment_method,
    COALESCE(SUM(a.service_revenue_price), 0) as total_revenue,
    COUNT(*)::bigint as appointment_count,
    CASE 
      WHEN v_total_revenue > 0 THEN 
        (COALESCE(SUM(a.service_revenue_price), 0) / v_total_revenue) * 100
      ELSE 0 
    END as percentage
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status IN ('confirmado', 'concluido')
  GROUP BY a.payment_method
  ORDER BY total_revenue DESC;
END;
$$;

-- =====================================================
-- 7. FUNÇÃO: PERFORMANCE POR PROFISSIONAL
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
      s.nome,
      SUM(
        EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 3600
      ) * (p_end_date - p_start_date + 1) / 7.0 as available_hours
    FROM staff_shifts ss
    JOIN staff s ON s.id = ss.staff_id
    WHERE ss.user_id = p_user_id
      AND ss.is_working = true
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
-- 8. FUNÇÃO: HEATMAP DE OCUPAÇÃO
-- =====================================================
-- Retorna matriz de ocupação por dia da semana e hora

CREATE OR REPLACE FUNCTION get_occupancy_heatmap(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE (
  day_of_week integer,
  hour integer,
  appointment_count bigint
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    EXTRACT(DOW FROM a.date)::integer as day_of_week,
    EXTRACT(HOUR FROM a.start_time)::integer as hour,
    COUNT(*)::bigint as appointment_count
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status IN ('confirmado', 'concluido')
  GROUP BY 
    EXTRACT(DOW FROM a.date),
    EXTRACT(HOUR FROM a.start_time)
  ORDER BY day_of_week, hour;
END;
$$;

-- =====================================================
-- 9. FUNÇÃO: OCUPAÇÃO POR DIA DA SEMANA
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
      ss.day_of_week,
      SUM(EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 3600) * 
        ((p_end_date - p_start_date + 1) / 7.0) as hours
    FROM staff_shifts ss
    WHERE ss.user_id = p_user_id
      AND ss.is_working = true
    GROUP BY ss.day_of_week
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
-- 10. FUNÇÃO: NOVOS VS CLIENTES RECORRENTES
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
    AND a.status IN ('confirmado', 'concluido')
    AND a.client_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM appointments a2
      WHERE a2.user_id = a.user_id
        AND a2.client_id = a.client_id
        AND a2.date < p_start_date
        AND a2.status IN ('confirmado', 'concluido')
    );

  -- Total de clientes únicos no período
  SELECT COUNT(DISTINCT client_id) INTO v_total
  FROM appointments
  WHERE user_id = p_user_id
    AND date BETWEEN p_start_date AND p_end_date
    AND status IN ('confirmado', 'concluido')
    AND client_id IS NOT NULL;

  -- Clientes recorrentes
  v_returning_clients := v_total - v_new_clients;

  RETURN QUERY SELECT 
    v_new_clients,
    v_returning_clients,
    v_total,
    CASE 
      WHEN v_total > 0 THEN (v_returning_clients::numeric / v_total) * 100
      ELSE 0 
    END as retention_rate;
END;
$$;

-- =====================================================
-- 11. FUNÇÃO: KPIs DO DASHBOARD
-- =====================================================
-- Retorna todos os KPIs principais em uma única query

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

  -- Novos clientes
  SELECT new_clients INTO v_new_clients
  FROM get_client_retention(p_user_id, p_start_date, p_end_date);

  -- Taxa de ocupação
  SELECT occupancy_rate INTO v_occupancy
  FROM get_occupancy_rate(p_user_id, p_start_date, p_end_date);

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
-- 12. COMENTÁRIOS NAS TABELAS E FUNÇÕES
-- =====================================================

COMMENT ON TABLE business_goals IS 'Metas mensais definidas pelo usuário para acompanhamento de performance';
COMMENT ON COLUMN business_goals.month IS 'Primeiro dia do mês (ex: 2025-01-01)';
COMMENT ON COLUMN business_goals.revenue_goal IS 'Meta de receita mensal em R$';
COMMENT ON COLUMN business_goals.appointment_goal IS 'Meta de quantidade de agendamentos no mês';
COMMENT ON COLUMN business_goals.new_client_goal IS 'Meta de novos clientes no mês';
COMMENT ON COLUMN business_goals.occupancy_goal IS 'Meta de taxa de ocupação da agenda em %';

COMMENT ON FUNCTION get_occupancy_rate IS 'Calcula taxa de ocupação da agenda baseado em staff_shifts e appointments';
COMMENT ON FUNCTION get_daily_revenue IS 'Retorna receita diária para gráfico de tendência';
COMMENT ON FUNCTION get_top_services_by_revenue IS 'Top N serviços por receita gerada';
COMMENT ON FUNCTION get_top_services_by_count IS 'Top N serviços por quantidade de agendamentos';
COMMENT ON FUNCTION get_payment_method_distribution IS 'Distribuição de receita por método de pagamento';
COMMENT ON FUNCTION get_staff_performance IS 'Performance de cada profissional no período';
COMMENT ON FUNCTION get_occupancy_heatmap IS 'Matriz de ocupação por dia da semana e hora do dia';
COMMENT ON FUNCTION get_weekly_occupancy IS 'Ocupação agregada por dia da semana';
COMMENT ON FUNCTION get_client_retention IS 'Clientes novos vs recorrentes e taxa de retenção';
COMMENT ON FUNCTION get_dashboard_kpis IS 'Todos os KPIs principais em uma única query';

-- =====================================================
-- FIM DO SCRIPT
-- =====================================================
-- Execute este script no Supabase SQL Editor
-- Após executar, confirme para que o desenvolvimento continue
-- =====================================================

SELECT 'Database setup completed successfully!' as status;
