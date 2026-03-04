-- =====================================================
-- VIEW: insights_service_profit_monthly
-- Relatório de Insights por Serviço (Mensal)
-- =====================================================
-- Este script cria a VIEW para análise de lucro por serviço
-- com alocação proporcional de custos fixos mensais.
--
-- IMPORTANTE: Execute este SQL manualmente no Supabase SQL Editor
-- =====================================================

CREATE OR REPLACE VIEW insights_service_profit_monthly AS
WITH 
-- CTE 1: Agendamentos finalizados com informações básicas
finalized_appointments AS (
  SELECT 
    a.id as appointment_id,
    a.user_id,
    a.date,
    COALESCE(a.discount_value, 0) as appointment_discount,
    -- Extrair primeiro dia do mês no timezone local (YYYY-MM-01)
    DATE_TRUNC('month', a.date)::date as month
  FROM appointments a
  WHERE a.status = 'finalizado'
),

-- CTE 2: Serviços por agendamento com cálculos base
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
    ast.commission_amount
  FROM finalized_appointments fa
  INNER JOIN appointment_services ast ON ast.appointment_id = fa.appointment_id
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
    -- Desconto proporcional: (unit_price / total_agendamento) * desconto_agendamento
    CASE 
      WHEN at.appointment_total > 0 THEN 
        (sl.unit_price / at.appointment_total) * sl.appointment_discount
      ELSE 0
    END as discount_allocated,
    -- Receita líquida da linha (antes de comissão e custos)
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
    -- Comissão: priorizar commission_amount explícito, senão calcular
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

-- CTE 6: Agregação por usuário, mês e serviço
service_monthly_aggregates AS (
  SELECT 
    user_id,
    month,
    service_id,
    service_name,
    SUM(unit_price) as revenue_total,
    SUM(discount_allocated) as discount_total,
    SUM(commission_value) as commission_total,
    0::numeric as product_cost_total, -- Placeholder para evolução futura
    COUNT(*) as appointments_count
  FROM lines_with_commission
  GROUP BY user_id, month, service_id, service_name
),

-- CTE 7: Custo fixo total por usuário e mês
monthly_fixed_costs_total AS (
  SELECT 
    user_id,
    -- Converter (year, month) em primeiro dia do mês
    make_date(year, month, 1) as month,
    SUM(COALESCE(value, 0)) as fixed_cost_total
  FROM monthly_fixed_costs
  WHERE is_paid = true
  GROUP BY user_id, year, month
),

-- CTE 8: Receita total mensal por usuário (para alocação proporcional)
monthly_revenue_total AS (
  SELECT 
    user_id,
    month,
    SUM(revenue_total) as total_revenue
  FROM service_monthly_aggregates
  GROUP BY user_id, month
),

-- CTE 9: Junção final com alocação de custo fixo
final_with_fixed_costs AS (
  SELECT 
    sma.user_id,
    sma.month,
    sma.service_id,
    sma.service_name,
    sma.revenue_total,
    sma.discount_total,
    sma.commission_total,
    sma.product_cost_total,
    sma.appointments_count,
    -- Alocar custo fixo proporcionalmente à receita do serviço
    CASE 
      WHEN mrt.total_revenue > 0 AND mfc.fixed_cost_total IS NOT NULL THEN
        (sma.revenue_total / mrt.total_revenue) * mfc.fixed_cost_total
      ELSE 0
    END as fixed_cost_allocated
  FROM service_monthly_aggregates sma
  LEFT JOIN monthly_fixed_costs_total mfc 
    ON mfc.user_id = sma.user_id 
    AND mfc.month = sma.month
  LEFT JOIN monthly_revenue_total mrt 
    ON mrt.user_id = sma.user_id 
    AND mrt.month = sma.month
)

-- Seleção final com cálculo de lucro
SELECT 
  user_id,
  month,
  service_id,
  service_name,
  revenue_total,
  discount_total,
  commission_total,
  product_cost_total,
  fixed_cost_allocated,
  -- Lucro = receita - desconto - comissão - custo_produto - custo_fixo_alocado
  (revenue_total - discount_total - commission_total - product_cost_total - fixed_cost_allocated) as profit_total,
  appointments_count,
  -- Lucro por atendimento (protegido contra divisão por zero)
  CASE 
    WHEN appointments_count > 0 THEN
      (revenue_total - discount_total - commission_total - product_cost_total - fixed_cost_allocated) / appointments_count
    ELSE 0
  END as profit_per_appointment
FROM final_with_fixed_costs
ORDER BY month DESC, profit_total DESC;

-- =====================================================
-- Comentários e documentação
-- =====================================================
COMMENT ON VIEW insights_service_profit_monthly IS 
'Relatório mensal de lucro por serviço com alocação proporcional de custos fixos. 
Calcula receita, descontos, comissões e custos para determinar lucro real por serviço.
Preparado para evolução futura incluindo custos de produtos.';

-- =====================================================
-- INSTRUÇÕES PARA EVOLUÇÃO FUTURA - CUSTO DE PRODUTOS
-- =====================================================
-- Para adicionar custo de produtos no futuro, modifique a CTE "lines_with_commission"
-- adicionando JOIN com service_products e product_purchases para calcular:
-- 
-- OPÇÃO A (BOM - Bill of Materials):
--   1. Usar service_products para listar produtos por serviço
--   2. Calcular custo médio ponderado de product_purchases
--   3. Multiplicar quantidade do BOM pelo custo médio
--
-- OPÇÃO B (Consumo Real):
--   1. Se appointment_services.products_used tiver dados de consumo real
--   2. Somar custos dos produtos consumidos por atendimento
--
-- Exemplo de CTE adicional (não implementado agora):
--
-- product_costs AS (
--   SELECT 
--     lwc.line_id,
--     COALESCE(SUM(sp.quantity * pp.avg_cost), 0) as line_product_cost
--   FROM lines_with_commission lwc
--   LEFT JOIN service_products sp ON sp.service_id = lwc.service_id
--   LEFT JOIN (
--     SELECT product_id, AVG(unit_cost) as avg_cost
--     FROM product_purchases
--     GROUP BY product_id
--   ) pp ON pp.product_id = sp.product_id
--   GROUP BY lwc.line_id
-- )
--
-- Depois juntar na CTE "service_monthly_aggregates" somando line_product_cost
-- =====================================================

