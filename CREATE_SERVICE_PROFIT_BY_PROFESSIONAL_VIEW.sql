-- =====================================================
-- VIEW: insights_service_profit_by_professional_monthly
-- Relatório de Insights por Serviço e Profissional (Mensal)
-- =====================================================
-- Este script cria a VIEW para análise de lucro por serviço
-- AGREGADO POR PROFISSIONAL com alocação proporcional de custos.
--
-- IMPORTANTE: Execute este SQL manualmente no Supabase SQL Editor
-- Esta VIEW é ADICIONAL à VIEW existente (não substitui)
-- =====================================================

CREATE OR REPLACE VIEW insights_service_profit_by_professional_monthly AS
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
    ast.commission_amount,
    ast.products_used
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
    s.nome as professional_name,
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

-- CTE 6: Calcular custo de produtos por linha
lines_with_product_cost AS (
  SELECT 
    lwc.*,
    -- Extrair custo total dos produtos usados do campo JSONB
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
service_professional_monthly_aggregates AS (
  SELECT 
    user_id,
    month,
    service_id,
    service_name,
    professional_id,
    MAX(professional_name) as professional_name, -- MAX pega o valor não-nulo
    SUM(unit_price) as revenue_total,
    SUM(discount_allocated) as discount_total,
    SUM(commission_value) as commission_total,
    SUM(product_cost) as product_cost_total,
    COUNT(*) as appointments_count
  FROM lines_with_product_cost
  GROUP BY user_id, month, service_id, service_name, professional_id
),

-- CTE 8: Custo fixo total por usuário e mês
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

-- CTE 9: Receita total mensal por usuário (para alocação proporcional)
monthly_revenue_total AS (
  SELECT 
    user_id,
    month,
    SUM(revenue_total) as total_revenue
  FROM service_professional_monthly_aggregates
  GROUP BY user_id, month
),

-- CTE 10: Junção final com alocação de custo fixo
final_with_fixed_costs AS (
  SELECT 
    spma.user_id,
    spma.month,
    spma.service_id,
    spma.service_name,
    spma.professional_id,
    spma.professional_name,
    spma.revenue_total,
    spma.discount_total,
    spma.commission_total,
    spma.product_cost_total,
    spma.appointments_count,
    -- Alocar custo fixo proporcionalmente à receita do serviço/profissional
    CASE 
      WHEN mrt.total_revenue > 0 AND mfc.fixed_cost_total IS NOT NULL THEN
        (spma.revenue_total / mrt.total_revenue) * mfc.fixed_cost_total
      ELSE 0
    END as fixed_cost_allocated
  FROM service_professional_monthly_aggregates spma
  LEFT JOIN monthly_fixed_costs_total mfc 
    ON mfc.user_id = spma.user_id 
    AND mfc.month = spma.month
  LEFT JOIN monthly_revenue_total mrt 
    ON mrt.user_id = spma.user_id 
    AND mrt.month = spma.month
)

-- Seleção final com cálculo de lucro
SELECT 
  user_id,
  month,
  service_id,
  service_name,
  professional_id,
  professional_name,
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
COMMENT ON VIEW insights_service_profit_by_professional_monthly IS 
'Relatório mensal de lucro por serviço AGREGADO POR PROFISSIONAL
com alocação proporcional de custos fixos e custo real de produtos.
Permite análise de performance individual de cada profissional por serviço.';

-- =====================================================
-- DIFERENÇAS DA VIEW ORIGINAL
-- =====================================================
-- 1. Agregação ADICIONAL por professional_id
-- 2. Inclui professional_name para facilitar filtros
-- 3. Permite análise de lucro separado por profissional
-- 4. Mesmo serviço aparece múltiplas vezes (uma por profissional)
--
-- EXEMPLO DE USO:
-- SELECT * FROM insights_service_profit_by_professional_monthly
-- WHERE user_id = 'xxx'
--   AND month = '2025-01-01'
--   AND professional_id = 'yyy'
-- ORDER BY profit_total DESC;
-- =====================================================
