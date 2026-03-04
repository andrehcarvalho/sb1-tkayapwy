-- =====================================================
-- VERSÃO 3: USA APENAS DURATION DO APPOINTMENT (SIMPLES)
-- =====================================================
-- Ignora services, usa apenas start_time e end_time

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
  -- PASSO 1: CALCULAR MINUTOS DISPONÍVEIS
  SELECT COALESCE(SUM(
    EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 60
  ), 0) INTO v_available_minutes
  FROM staff_shifts ss
  CROSS JOIN generate_series(p_start_date, p_end_date, '1 day'::interval) AS dates(date)
  WHERE ss.user_id = p_user_id
    AND EXTRACT(ISODOW FROM dates.date)::integer = ss.weekday;

  -- PASSO 2: CALCULAR MINUTOS OCUPADOS
  -- USA APENAS a diferença entre end_time e start_time
  SELECT COALESCE(SUM(
    EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 60
  ), 0) INTO v_booked_minutes
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status IN ('finalizado', 'pendente');

  -- PASSO 3: CALCULAR PERCENTUAL
  IF v_available_minutes > 0 THEN
    v_rate := (v_booked_minutes / v_available_minutes) * 100;
  ELSE
    v_rate := 0;
  END IF;

  RETURN QUERY SELECT 
    ROUND(v_available_minutes / 60.0, 2) as total_available_hours,
    ROUND(v_booked_minutes / 60.0, 2) as total_booked_hours,
    ROUND(v_rate, 2) as occupancy_rate;
END;
$$;

SELECT 'V3: Usa apenas start_time/end_time do appointment' as status;
