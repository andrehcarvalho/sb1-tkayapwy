-- =====================================================
-- RELATÓRIO DE COMISSIONAMENTO COM CUSTOS DE PRODUTOS
-- =====================================================
-- Este script cria as RPCs necessárias para calcular comissões
-- considerando descontos proporcionais e custos de produtos

-- =====================================================
-- 1. RPC: commissions_earnings
-- Retorna serviços finalizados com comissão calculada corretamente
-- =====================================================
CREATE OR REPLACE FUNCTION commissions_earnings(
  p_user_id uuid,
  p_start text,
  p_end text,
  p_staff_id uuid DEFAULT NULL
)
RETURNS TABLE (
  appointment_id uuid,
  service_id uuid,
  service_name text,
  date text,
  client_name text,
  staff_id uuid,
  total_value numeric,
  commission_percent numeric,
  commission_amount numeric,
  discount_amount numeric,
  products_cost numeric,
  net_value numeric
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_appointment record;
  v_service record;
  v_appointment_total numeric;
  v_discount_proportional numeric;
  v_products_cost numeric;
  v_net_value numeric;
  v_commission_amount numeric;
  v_commission_percent numeric;
  v_product jsonb;
BEGIN
  -- Loop por todos os agendamentos finalizados no período
  FOR v_appointment IN
    SELECT 
      a.id,
      a.date_time::date::text as date,
      a.discount_amount,
      c.nome as client_name
    FROM appointments a
    LEFT JOIN clients c ON c.id = a.client_id
    WHERE a.user_id = p_user_id
      AND a.status = 'finalizado'
      AND a.date_time::date BETWEEN p_start::date AND p_end::date
  LOOP
    -- Calcular total do agendamento (soma de todos os serviços)
    SELECT COALESCE(SUM(unit_price), 0)
    INTO v_appointment_total
    FROM appointment_services
    WHERE appointment_id = v_appointment.id;

    -- Se total é zero, pular este agendamento
    IF v_appointment_total = 0 THEN
      CONTINUE;
    END IF;

    -- Loop por cada serviço do agendamento
    FOR v_service IN
      SELECT 
        ast.id,
        ast.service_name,
        ast.unit_price,
        ast.professional_id,
        ast.commission_percent,
        ast.products_used,
        s.comissao_percentual as staff_default_commission
      FROM appointment_services ast
      LEFT JOIN staff s ON s.id = ast.professional_id
      WHERE ast.appointment_id = v_appointment.id
        AND (p_staff_id IS NULL OR ast.professional_id = p_staff_id)
    LOOP
      -- Calcular desconto proporcional
      v_discount_proportional := (v_service.unit_price / v_appointment_total) * COALESCE(v_appointment.discount_amount, 0);

      -- Calcular custo de produtos deste serviço
      v_products_cost := 0;
      IF v_service.products_used IS NOT NULL AND jsonb_array_length(v_service.products_used) > 0 THEN
        FOR v_product IN SELECT * FROM jsonb_array_elements(v_service.products_used)
        LOOP
          v_products_cost := v_products_cost + COALESCE((v_product->>'total_cost')::numeric, 0);
        END LOOP;
      END IF;

      -- Calcular valor líquido
      v_net_value := v_service.unit_price - v_discount_proportional - v_products_cost;

      -- Usar comissão do serviço se existir, senão usar do profissional
      v_commission_percent := COALESCE(v_service.commission_percent, v_service.staff_default_commission, 0);

      -- Calcular comissão
      v_commission_amount := (v_net_value * v_commission_percent / 100);

      -- Retornar linha apenas se houver profissional
      IF v_service.professional_id IS NOT NULL THEN
        appointment_id := v_appointment.id;
        service_id := v_service.id;
        service_name := v_service.service_name;
        date := v_appointment.date;
        client_name := v_appointment.client_name;
        staff_id := v_service.professional_id;
        total_value := v_service.unit_price;
        commission_percent := v_commission_percent;
        commission_amount := v_commission_amount;
        discount_amount := v_discount_proportional;
        products_cost := v_products_cost;
        net_value := v_net_value;
        
        RETURN NEXT;
      END IF;
    END LOOP;
  END LOOP;
END;
$$;

-- =====================================================
-- 2. RPC: commissions_summary
-- Resumo agregado por profissional
-- =====================================================
CREATE OR REPLACE FUNCTION commissions_summary(
  p_user_id uuid,
  p_start text,
  p_end text,
  p_staff_id uuid DEFAULT NULL
)
RETURNS TABLE (
  staff_id uuid,
  staff_name text,
  services_count bigint,
  services_total numeric,
  commissions_total numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    e.staff_id,
    s.nome as staff_name,
    COUNT(*)::bigint as services_count,
    SUM(e.total_value) as services_total,
    SUM(e.commission_amount) as commissions_total
  FROM commissions_earnings(p_user_id, p_start, p_end, p_staff_id) e
  LEFT JOIN staff s ON s.id = e.staff_id
  GROUP BY e.staff_id, s.nome
  ORDER BY s.nome;
END;
$$;

-- =====================================================
-- 3. RPC: commission_staff_summary  
-- Resumo com vales e saldo (usado pela interface atual)
-- =====================================================
CREATE OR REPLACE FUNCTION commission_staff_summary(
  p_user_id uuid,
  p_start text,
  p_end text
)
RETURNS TABLE (
  staff_id uuid,
  staff_name text,
  services_count bigint,
  services_total numeric,
  commissions_total numeric,
  advances_total numeric,
  balance numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH summary AS (
    SELECT * FROM commissions_summary(p_user_id, p_start, p_end, NULL)
  ),
  advances AS (
    SELECT 
      ca.staff_id,
      SUM(ca.amount) as total_advances
    FROM commission_advances ca
    WHERE ca.user_id = p_user_id
      AND ca.effective_date BETWEEN p_start::date AND p_end::date
    GROUP BY ca.staff_id
  )
  SELECT 
    s.staff_id,
    s.staff_name,
    s.services_count,
    s.services_total,
    s.commissions_total,
    COALESCE(a.total_advances, 0) as advances_total,
    s.commissions_total - COALESCE(a.total_advances, 0) as balance
  FROM summary s
  LEFT JOIN advances a ON a.staff_id = s.staff_id
  ORDER BY s.staff_name;
END;
$$;

-- =====================================================
-- Comentários
-- =====================================================
COMMENT ON FUNCTION commissions_earnings IS 'Retorna serviços finalizados com comissão calculada (desconto proporcional + custo produtos)';
COMMENT ON FUNCTION commissions_summary IS 'Resumo de comissões por profissional';
COMMENT ON FUNCTION commission_staff_summary IS 'Resumo completo com vales e saldo';
