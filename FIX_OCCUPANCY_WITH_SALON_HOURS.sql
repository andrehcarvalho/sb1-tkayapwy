-- =====================================================
-- CORREÇÃO FINAL: USA SALON_HOURS QUANDO SHIFT VAZIO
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
  v_has_staff_shifts boolean := false;
BEGIN
  -- ===================================================
  -- VERIFICAR SE TEM STAFF_SHIFTS
  -- ===================================================
  SELECT EXISTS(
    SELECT 1 FROM staff_shifts WHERE user_id = p_user_id
  ) INTO v_has_staff_shifts;

  -- ===================================================
  -- PASSO 1: CALCULAR MINUTOS DISPONÍVEIS
  -- ===================================================
  
  IF v_has_staff_shifts THEN
    -- TEM PROFISSIONAIS: usar staff_shifts
    SELECT COALESCE(SUM(
      EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 60
    ), 0) INTO v_available_minutes
    FROM staff_shifts ss
    CROSS JOIN generate_series(p_start_date, p_end_date, '1 day'::interval) AS dates(date)
    WHERE ss.user_id = p_user_id
      AND EXTRACT(ISODOW FROM dates.date)::integer = ss.weekday;
  ELSE
    -- NÃO TEM PROFISSIONAIS: usar salon_hours
    -- ATENÇÃO: salon_hours usa day_of_week (0=Domingo, 6=Sábado)
    -- ISODOW usa (1=Segunda, 7=Domingo)
    -- Conversão: ISODOW 7 = day_of_week 0, ISODOW 1-6 = day_of_week 1-6
    SELECT COALESCE(SUM(
      EXTRACT(EPOCH FROM (sh.close_time - sh.open_time)) / 60
    ), 0) INTO v_available_minutes
    FROM salon_hours sh
    CROSS JOIN generate_series(p_start_date, p_end_date, '1 day'::interval) AS dates(date)
    WHERE sh.user_id = p_user_id
      AND sh.is_open = true
      AND sh.day_of_week = CASE 
        WHEN EXTRACT(ISODOW FROM dates.date) = 7 THEN 0  -- Domingo
        ELSE EXTRACT(ISODOW FROM dates.date)::integer    -- Segunda-Sábado
      END;
  END IF;

  -- ===================================================
  -- PASSO 2: CALCULAR MINUTOS OCUPADOS
  -- ===================================================
  -- Usa apenas start_time e end_time do appointment
  
  SELECT COALESCE(SUM(
    EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 60
  ), 0) INTO v_booked_minutes
  FROM appointments a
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

  RETURN QUERY SELECT 
    ROUND(v_available_minutes / 60.0, 2) as total_available_hours,
    ROUND(v_booked_minutes / 60.0, 2) as total_booked_hours,
    ROUND(v_rate, 2) as occupancy_rate;
END;
$$;

-- =====================================================
-- COMENTÁRIO E TESTE
-- =====================================================

COMMENT ON FUNCTION get_occupancy_rate IS 
'Calcula taxa de ocupação usando staff_shifts (se existir) ou salon_hours (fallback). 
Appointments usam apenas start_time/end_time para calcular duração ocupada.
ATENÇÃO: salon_hours.day_of_week (0=Dom, 1-6=Seg-Sáb) vs ISODOW (1=Seg-Dom, 7=Dom)';

SELECT 
  'Fixed get_occupancy_rate' as status,
  'Uses salon_hours when staff_shifts is empty' as detail;
