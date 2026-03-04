-- =====================================================
-- CORREÇÃO: TAXA DE OCUPAÇÃO (VERSÃO SIMPLIFICADA)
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
BEGIN
  -- ===================================================
  -- PASSO 1: CALCULAR MINUTOS DISPONÍVEIS
  -- ===================================================
  -- Para cada dia no período, verificar quais turnos existem
  -- e somar os minutos de trabalho
  
  SELECT COALESCE(SUM(
    EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 60
  ), 0) INTO v_available_minutes
  FROM staff_shifts ss
  CROSS JOIN generate_series(p_start_date, p_end_date, '1 day'::interval) AS dates(date)
  WHERE ss.user_id = p_user_id
    AND EXTRACT(ISODOW FROM dates.date)::integer = ss.weekday;

  -- ===================================================
  -- PASSO 2: CALCULAR MINUTOS OCUPADOS
  -- ===================================================
  -- Somar a duração de todos os appointments finalizados/pendentes
  -- Usar duration_minutes do service, ou calcular pela diferença de horários
  
  SELECT COALESCE(SUM(
    CASE 
      WHEN s.duration_minutes IS NOT NULL AND s.duration_minutes > 0 
        THEN s.duration_minutes
      ELSE EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 60
    END
  ), 0) INTO v_booked_minutes
  FROM appointments a
  LEFT JOIN services s ON s.id = a.service_id
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status IN ('finalizado', 'pendente');

  -- ===================================================
  -- PASSO 3: CALCULAR PERCENTUAL
  -- ===================================================
  
  IF v_available_minutes > 0 THEN
    v_rate := (v_booked_minutes / v_available_minutes) * 100;
  ELSE
    v_rate := 0;
  END IF;

  -- Retornar valores em horas
  RETURN QUERY SELECT 
    ROUND(v_available_minutes / 60.0, 2) as total_available_hours,
    ROUND(v_booked_minutes / 60.0, 2) as total_booked_hours,
    ROUND(v_rate, 2) as occupancy_rate;
END;
$$;

-- =====================================================
-- TESTE MANUAL
-- =====================================================
-- Execute com seu user_id para verificar:
-- 
-- SELECT * FROM get_occupancy_rate(
--   'seu-user-id-aqui',
--   '2024-11-01',
--   '2024-11-03'
-- );
--
-- Deve retornar algo como:
-- total_available_hours | total_booked_hours | occupancy_rate
-- 24.00                 | 8.50               | 35.42
-- =====================================================

SELECT 'Fixed get_occupancy_rate - taxa deve estar entre 0 e 100%' as status;
