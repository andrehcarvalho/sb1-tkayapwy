-- =====================================================
-- ATUALIZAÇÃO: insights_service_profitability_hourly
-- Adicionar suporte a filtro por profissional
-- =====================================================

-- DROP da view atual
DROP VIEW IF EXISTS insights_service_profitability_hourly;

-- RECRIAÇÃO da view com professional_id
CREATE OR REPLACE VIEW insights_service_profitability_hourly AS
WITH 
-- CTE 1: Agendamentos finalizados com informações básicas
finalized_appointments AS (
  SELECT 
    a.id as appointment_id,
    a.user_id,
    a.date,
    COALESCE(a.discount_value, 0) as appointment_discount,
    DATE_TRUNC('month', a.date)::date as month
  FROM appointments a
  WHERE a.status = 'finalizado'
),

-- CTE 2: Serviços por agendamento com profissional
service_lines AS (
  SELECT 
    fa.user_id,
    fa.month,
    ast.service_id,
    COALESCE(ast.service_name, ast.service_id::text) as service_name,
    ast.id as line_id,
    fa.appointment_id,
    COALESCE(ast.unit_price, 0) as unit_price,
    fa.appointment_discount,
    ast.professional_id,
    ast.commission_percent,
    ast.commission_amount,
    ast.products_used,
    s.duration_minutes
  FROM finalized_appointments fa
  INNER JOIN appointment_services ast ON ast.appointment_id = fa.appointment_id
  LEFT JOIN services s ON s.id = ast.service_id
),

-- CTE 3: Total por agendamento (para calcular proporção de desconto)
appointment_totals AS (
  SELECT 
    appointment_id,
    SUM(unit_price) as appointment_total
  FROM service_lines
  GROUP BY appointment_id
),

-- CTE 4: Linhas com desconto proporcional calculado
lines_with_discount AS (
  SELECT 
    sl.*,
    at.appointment_total,
    CASE 
      WHEN at.appointment_total > 0 THEN 
        (sl.unit_price / at.appointment_total) * sl.appointment_discount
      ELSE 0
    END as discount_allocated,
    sl.unit_price - CASE 
      WHEN at.appointment_total > 0 THEN 
        (sl.unit_price / at.appointment_total) * sl.appointment_discount
      ELSE 0
    END as net_line_revenue
  FROM service_lines sl
  INNER JOIN appointment_totals at ON at.appointment_id = sl.appointment_id
),

-- CTE 5: Comissões calculadas
lines_with_commission AS (
  SELECT 
    lwd.*,
    s.comissao_percentual as staff_default_commission,
    COALESCE(
      lwd.commission_amount,
      CASE 
        WHEN lwd.commission_percent IS NOT NULL THEN 
          (lwd.net_line_revenue * lwd.commission_percent / 100)
        WHEN s.comissao_percentual IS NOT NULL THEN
          (lwd.net_line_revenue * s.comissao_percentual / 100)
        ELSE 0
      END
    ) as commission_value
  FROM lines_with_discount lwd
  LEFT JOIN staff s ON s.id = lwd.professional_id
),

-- CTE 6: Calcular custo de produtos por linha
lines_with_product_cost AS (
  SELECT 
    lwc.*,
    CASE 
      WHEN lwc.products_used IS NOT NULL AND jsonb_array_length(lwc.products_used) > 0 THEN
        (
          SELECT COALESCE(SUM((item->>'total_cost')::numeric), 0)
          FROM jsonb_array_elements(lwc.products_used) AS item
        )
      ELSE 0
    END as product_cost
  FROM lines_with_commission lwc
),

-- CTE 7: Agregação por usuário, mês, serviço E PROFISSIONAL
service_professional_aggregates AS (
  SELECT 
    user_id,
    month,
    service_id,
    service_name,
    professional_id,
    MAX(duration_minutes) as duration_minutes,
    SUM(unit_price) as revenue_total,
    SUM(discount_allocated) as discount_total,
    SUM(commission_value) as commission_total,
    SUM(product_cost) as product_cost_total,
    COUNT(*) as appointments_count
  FROM lines_with_product_cost
  WHERE duration_minutes IS NOT NULL AND duration_minutes > 0
  GROUP BY user_id, month, service_id, service_name, professional_id
),

-- CTE 8: Custo fixo total por usuário e mês
monthly_fixed_costs_total AS (
  SELECT 
    user_id,
    make_date(year, month, 1) as month,
    SUM(COALESCE(value, 0)) as fixed_cost_total
  FROM monthly_fixed_costs
  WHERE is_paid = true
  GROUP BY user_id, year, month
),

-- CTE 9: Receita total mensal por usuário (para alocação proporcional)
monthly_revenue_total AS (
  SELECT 
    user_id,
    month,
    SUM(revenue_total) as total_revenue
  FROM service_professional_aggregates
  GROUP BY user_id, month
),

-- CTE 10: Junção final com alocação de custo fixo e cálculos de tempo
final_with_calculations AS (
  SELECT 
    sma.user_id,
    sma.month,
    sma.service_id,
    sma.service_name,
    sma.professional_id,
    sma.duration_minutes as service_duration_minutes,
    sma.revenue_total,
    sma.discount_total,
    sma.commission_total,
    sma.product_cost_total,
    sma.appointments_count,
    -- Alocar custo fixo proporcionalmente à receita
    CASE 
      WHEN mrt.total_revenue > 0 AND mfc.fixed_cost_total IS NOT NULL THEN
        (sma.revenue_total / mrt.total_revenue) * mfc.fixed_cost_total
      ELSE 0
    END as fixed_cost_allocated,
    -- Tempo total em minutos e horas
    sma.duration_minutes * sma.appointments_count as total_minutes,
    (sma.duration_minutes * sma.appointments_count) / 60.0 as total_hours
  FROM service_professional_aggregates sma
  LEFT JOIN monthly_fixed_costs_total mfc 
    ON mfc.user_id = sma.user_id 
    AND mfc.month = sma.month
  LEFT JOIN monthly_revenue_total mrt 
    ON mrt.user_id = sma.user_id 
    AND mrt.month = sma.month
)

-- Seleção final com todos os cálculos
SELECT 
  user_id,
  month,
  service_id,
  service_name,
  professional_id,
  revenue_total,
  discount_total,
  commission_total,
  product_cost_total,
  fixed_cost_allocated,
  -- Lucro = receita - desconto - comissão - custo_produto - custo_fixo_alocado
  (revenue_total - discount_total - commission_total - product_cost_total - fixed_cost_allocated) as profit_total,
  appointments_count,
  -- Lucro por atendimento
  CASE 
    WHEN appointments_count > 0 THEN
      (revenue_total - discount_total - commission_total - product_cost_total - fixed_cost_allocated) / appointments_count
    ELSE 0
  END as profit_per_appointment,
  -- Campos de tempo
  service_duration_minutes,
  total_minutes,
  total_hours,
  service_duration_minutes as avg_minutes_per_appointment,
  -- Rentabilidade por hora
  CASE 
    WHEN total_hours > 0 THEN 
      (revenue_total - discount_total - commission_total - product_cost_total - fixed_cost_allocated) / total_hours
    ELSE 0
  END as profit_per_hour,
  -- Ranking de eficiência
  CASE 
    WHEN total_hours > 0 THEN
      ROUND(((revenue_total - discount_total - commission_total - product_cost_total - fixed_cost_allocated) / total_hours) / 
            NULLIF((revenue_total - discount_total - commission_total - product_cost_total - fixed_cost_allocated), 0) * 100, 2)
    ELSE 0
  END as efficiency_ratio
FROM final_with_calculations
ORDER BY month DESC, profit_per_hour DESC;

-- =====================================================
-- Comentários
-- =====================================================
COMMENT ON VIEW insights_service_profitability_hourly IS 
'Relatório de rentabilidade por hora de cada serviço, com suporte a filtro por profissional.
Agrupa por user_id, month, service_id E professional_id para análise detalhada.';

-- =====================================================
-- IMPORTANTE: Esta view agora agrupa por profissional!
-- =====================================================
-- Para ver dados de TODOS os profissionais de um serviço,
-- você precisa SOMAR no frontend os registros do mesmo serviço.
-- 
-- Exemplo:
-- - Serviço "Corte" com Professional A: R$ 50/h
-- - Serviço "Corte" com Professional B: R$ 60/h
-- - Total do serviço "Corte": soma de ambos
-- =====================================================
