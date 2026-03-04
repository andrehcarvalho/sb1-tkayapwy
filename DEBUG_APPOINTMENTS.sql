-- =====================================================
-- DEBUG: VERIFICAR APPOINTMENTS
-- =====================================================

-- Ver todos appointments no período
SELECT 
    a.id,
    a.date,
    a.start_time,
    a.end_time,
    a.status,
    a.client_name,
    EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 60 as duracao_minutos,
    -- Ver se tem múltiplos serviços
    (SELECT COUNT(*) FROM appointment_services aps WHERE aps.appointment_id = a.id) as num_services
FROM appointments a
WHERE a.user_id = 'seu-user-id'  -- TROCAR AQUI
    AND a.date BETWEEN '2024-11-01' AND '2024-11-03'  -- TROCAR AQUI
    AND a.status IN ('finalizado', 'pendente')
ORDER BY a.date, a.start_time;

-- =====================================================
-- TOTAL
-- =====================================================

SELECT 
    COUNT(*) as total_appointments,
    SUM(EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 60) / 60.0 as total_horas_appointments
FROM appointments a
WHERE a.user_id = 'seu-user-id'  -- TROCAR AQUI
    AND a.date BETWEEN '2024-11-01' AND '2024-11-03'  -- TROCAR AQUI
    AND a.status IN ('finalizado', 'pendente');

-- =====================================================
-- VERIFICAR SE HÁ MÚLTIPLOS SERVIÇOS NO MESMO APPOINTMENT
-- =====================================================

SELECT 
    a.id,
    a.date,
    a.client_name,
    COUNT(aps.id) as qtd_servicos,
    SUM(aps.duration_minutes) as soma_duracao_servicos,
    EXTRACT(EPOCH FROM (a.end_time - a.start_time)) / 60 as duracao_appointment
FROM appointments a
LEFT JOIN appointment_services aps ON aps.appointment_id = a.id
WHERE a.user_id = 'seu-user-id'  -- TROCAR AQUI
    AND a.date BETWEEN '2024-11-01' AND '2024-11-03'  -- TROCAR AQUI
    AND a.status IN ('finalizado', 'pendente')
GROUP BY a.id, a.date, a.client_name, a.start_time, a.end_time
ORDER BY a.date, a.start_time;
