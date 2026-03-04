-- =====================================================
-- CORREÇÃO FINAL: get_dashboard_kpis
-- =====================================================
-- Corrige conflito de nomes entre variável e coluna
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
-- FIM DA CORREÇÃO
-- =====================================================

SELECT 'get_dashboard_kpis fixed successfully (v2)!' as status;
