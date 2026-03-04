-- =====================================================
-- DEBUG: VERIFICAR SALON_HOURS
-- =====================================================

-- 1. Ver os horários cadastrados do salão
SELECT 
    day_of_week,
    CASE day_of_week
        WHEN 0 THEN 'Domingo'
        WHEN 1 THEN 'Segunda'
        WHEN 2 THEN 'Terça'
        WHEN 3 THEN 'Quarta'
        WHEN 4 THEN 'Quinta'
        WHEN 5 THEN 'Sexta'
        WHEN 6 THEN 'Sábado'
    END as dia_nome,
    is_open,
    open_time,
    close_time,
    EXTRACT(EPOCH FROM (close_time - open_time)) / 60 as minutos_por_dia
FROM salon_hours
WHERE user_id = 'seu-user-id'  -- TROCAR AQUI
ORDER BY day_of_week;

-- =====================================================
-- 2. Simular o cálculo para 3 dias específicos
-- =====================================================

SELECT 
    dates.date,
    EXTRACT(ISODOW FROM dates.date) as isodow,
    CASE 
        WHEN EXTRACT(ISODOW FROM dates.date) = 7 THEN 0
        ELSE EXTRACT(ISODOW FROM dates.date)::integer
    END as day_of_week_convertido,
    sh.day_of_week as salon_day_of_week,
    sh.is_open,
    sh.open_time,
    sh.close_time,
    EXTRACT(EPOCH FROM (sh.close_time - sh.open_time)) / 60 as minutos
FROM generate_series('2024-11-01'::date, '2024-11-03'::date, '1 day'::interval) AS dates(date)
LEFT JOIN salon_hours sh ON sh.user_id = 'seu-user-id'  -- TROCAR AQUI
    AND sh.is_open = true
    AND sh.day_of_week = CASE 
        WHEN EXTRACT(ISODOW FROM dates.date) = 7 THEN 0
        ELSE EXTRACT(ISODOW FROM dates.date)::integer
    END;

-- =====================================================
-- 3. Total calculado (igual à função)
-- =====================================================

SELECT 
    SUM(EXTRACT(EPOCH FROM (sh.close_time - sh.open_time)) / 60) / 60.0 as total_horas,
    COUNT(*) as total_dias_abertos
FROM salon_hours sh
CROSS JOIN generate_series('2024-11-01'::date, '2024-11-03'::date, '1 day'::interval) AS dates(date)
WHERE sh.user_id = 'seu-user-id'  -- TROCAR AQUI
    AND sh.is_open = true
    AND sh.day_of_week = CASE 
        WHEN EXTRACT(ISODOW FROM dates.date) = 7 THEN 0
        ELSE EXTRACT(ISODOW FROM dates.date)::integer
    END;
