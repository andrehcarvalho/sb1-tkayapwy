-- =====================================================
-- DEBUG: POR QUE 269 HORAS DE APPOINTMENTS?
-- =====================================================

-- Verificar appointments no período (troque as datas e user_id)
-- SUBSTITUA 'seu-user-id' pelo seu UUID real

SELECT 
    a.id,
    a.date,
    a.start_time,
    a.end_time,
    a.status,
    s.name as service_name,
    s.duration_minutes,
    -- Duração calculada pela diferença de horários (em minutos)
    EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 60 as calculated_minutes,
    -- Duração que está sendo usada pela função
    CASE 
        WHEN s.duration_minutes IS NOT NULL AND s.duration_minutes > 0 
            THEN s.duration_minutes
        ELSE EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 60
    END as used_minutes
FROM appointments a
LEFT JOIN services s ON s.id = a.service_id
WHERE a.user_id = 'seu-user-id'  -- TROCAR AQUI
    AND a.date BETWEEN '2024-11-01' AND '2024-11-03'  -- TROCAR AQUI
    AND a.status IN ('finalizado', 'pendente')
ORDER BY a.date, a.start_time;

-- =====================================================
-- SOMAR TOTAL PARA CONFIRMAR
-- =====================================================

SELECT 
    COUNT(*) as total_appointments,
    SUM(
        CASE 
            WHEN s.duration_minutes IS NOT NULL AND s.duration_minutes > 0 
                THEN s.duration_minutes
            ELSE EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 60
        END
    ) / 60.0 as total_hours,
    AVG(
        CASE 
            WHEN s.duration_minutes IS NOT NULL AND s.duration_minutes > 0 
                THEN s.duration_minutes
            ELSE EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 60
        END
    ) as avg_minutes
FROM appointments a
LEFT JOIN services s ON s.id = a.service_id
WHERE a.user_id = 'seu-user-id'  -- TROCAR AQUI
    AND a.date BETWEEN '2024-11-01' AND '2024-11-03'  -- TROCAR AQUI
    AND a.status IN ('finalizado', 'pendente');

-- =====================================================
-- VERIFICAR SE HÁ APPOINTMENTS COM MÚLTIPLOS SERVIÇOS
-- =====================================================

SELECT 
    a.id,
    a.date,
    a.client_name,
    COUNT(aps.id) as num_services,
    SUM(aps.duration_minutes) as total_service_minutes
FROM appointments a
LEFT JOIN appointment_services aps ON aps.appointment_id = a.id
WHERE a.user_id = 'seu-user-id'  -- TROCAR AQUI
    AND a.date BETWEEN '2024-11-01' AND '2024-11-03'  -- TROCAR AQUI
    AND a.status IN ('finalizado', 'pendente')
GROUP BY a.id, a.date, a.client_name
ORDER BY a.date;
