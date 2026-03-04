-- ============================================================================
-- DIAGNÓSTICO COMPLETO DO DASHBOARD
-- Execute este SQL no Supabase SQL Editor e me mande TODOS os resultados
-- ============================================================================

-- ============================================================================
-- PARTE 1: VERIFICAR QUAIS FUNÇÕES JÁ EXISTEM
-- ============================================================================
SELECT '=== PARTE 1: FUNÇÕES EXISTENTES ===' as secao;

SELECT 
    routine_name,
    routine_type
FROM information_schema.routines
WHERE routine_schema = 'public'
    AND (
        routine_name LIKE '%dashboard%'
        OR routine_name LIKE '%daily%'
        OR routine_name LIKE '%top_service%'
        OR routine_name LIKE '%payment%'
        OR routine_name LIKE '%staff_performance%'
        OR routine_name LIKE '%weekly_occupancy%'
    )
ORDER BY routine_name;

-- ============================================================================
-- PARTE 2: TESTAR FUNÇÕES CONHECIDAS QUE JÁ EXISTEM
-- ============================================================================
SELECT '=== PARTE 2: TESTE get_dashboard_kpis ===' as secao;

SELECT * FROM get_dashboard_kpis(
    'b972e0f4-0908-4dc2-9397-10dc48b294c3'::uuid,
    (CURRENT_DATE - INTERVAL '30 days')::date,
    CURRENT_DATE
);

SELECT '=== PARTE 2: TESTE get_staff_performance ===' as secao;

SELECT * FROM get_staff_performance(
    'b972e0f4-0908-4dc2-9397-10dc48b294c3'::uuid,
    (CURRENT_DATE - INTERVAL '30 days')::date,
    CURRENT_DATE
);

SELECT '=== PARTE 2: TESTE get_weekly_occupancy ===' as secao;

SELECT * FROM get_weekly_occupancy(
    'b972e0f4-0908-4dc2-9397-10dc48b294c3'::uuid,
    (CURRENT_DATE - INTERVAL '7 days')::date,
    CURRENT_DATE
);

-- ============================================================================
-- PARTE 3: TESTAR FUNÇÕES QUE PODEM NÃO EXISTIR (ignorar erros)
-- ============================================================================
SELECT '=== PARTE 3: TESTE get_daily_revenue ===' as secao;

-- Se der erro, copie a mensagem de erro
SELECT * FROM get_daily_revenue(
    'b972e0f4-0908-4dc2-9397-10dc48b294c3'::uuid,
    (CURRENT_DATE - INTERVAL '30 days')::date,
    CURRENT_DATE
) LIMIT 10;

SELECT '=== PARTE 3: TESTE get_top_services_by_revenue ===' as secao;

-- Se der erro, copie a mensagem de erro
SELECT * FROM get_top_services_by_revenue(
    'b972e0f4-0908-4dc2-9397-10dc48b294c3'::uuid,
    (CURRENT_DATE - INTERVAL '30 days')::date,
    CURRENT_DATE,
    5
);

SELECT '=== PARTE 3: TESTE get_top_services_by_count ===' as secao;

-- Se der erro, copie a mensagem de erro
SELECT * FROM get_top_services_by_count(
    'b972e0f4-0908-4dc2-9397-10dc48b294c3'::uuid,
    (CURRENT_DATE - INTERVAL '30 days')::date,
    CURRENT_DATE,
    5
);

SELECT '=== PARTE 3: TESTE get_payment_method_distribution ===' as secao;

-- Se der erro, copie a mensagem de erro
SELECT * FROM get_payment_method_distribution(
    'b972e0f4-0908-4dc2-9397-10dc48b294c3'::uuid,
    (CURRENT_DATE - INTERVAL '30 days')::date,
    CURRENT_DATE
);

-- ============================================================================
-- PARTE 4: DEBUG DA OCUPAÇÃO (POR QUE 4.37%?)
-- ============================================================================
SELECT '=== PARTE 4.1: HORAS POR SEMANA DO SALÃO ===' as secao;

SELECT 
    weekday,
    is_open,
    open_time,
    close_time,
    CASE 
        WHEN is_open THEN 
            EXTRACT(EPOCH FROM (close_time - open_time)) / 3600
        ELSE 0 
    END as horas_por_dia
FROM salon_hours
WHERE user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3'
ORDER BY weekday;

SELECT '=== PARTE 4.2: TOTAL HORAS/SEMANA ===' as secao;

SELECT 
    SUM(
        CASE 
            WHEN is_open THEN 
                EXTRACT(EPOCH FROM (close_time - open_time)) / 3600
            ELSE 0 
        END
    ) as total_horas_por_semana
FROM salon_hours
WHERE user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3';

SELECT '=== PARTE 4.3: STAFF ATIVOS ===' as secao;

SELECT 
    id,
    name,
    ativo
FROM staff
WHERE user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3'
ORDER BY ativo DESC, name;

SELECT '=== PARTE 4.4: CÁLCULO HORAS DISPONÍVEIS (30 dias) ===' as secao;

WITH date_range AS (
    SELECT 
        CURRENT_DATE - INTERVAL '30 days' as start_date,
        CURRENT_DATE as end_date
),
days_in_period AS (
    SELECT 
        generate_series(
            (SELECT start_date FROM date_range),
            (SELECT end_date FROM date_range),
            '1 day'::interval
        )::date as day
),
daily_hours AS (
    SELECT 
        dip.day,
        EXTRACT(DOW FROM dip.day) as dow,
        sh.is_open,
        CASE 
            WHEN sh.is_open THEN 
                EXTRACT(EPOCH FROM (sh.close_time - sh.open_time)) / 3600
            ELSE 0 
        END as hours_per_day
    FROM days_in_period dip
    LEFT JOIN salon_hours sh ON 
        sh.user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3'
        AND sh.weekday = EXTRACT(DOW FROM dip.day)
)
SELECT 
    COUNT(DISTINCT day) as dias_no_periodo,
    SUM(hours_per_day) as total_horas_salao,
    (SELECT COUNT(*) FROM staff WHERE user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3' AND ativo = true) as num_staff,
    SUM(hours_per_day) * (SELECT COUNT(*) FROM staff WHERE user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3' AND ativo = true) as total_horas_disponiveis
FROM daily_hours;

SELECT '=== PARTE 4.5: HORAS OCUPADAS (appointments finalizados) ===' as secao;

SELECT 
    COUNT(*) as total_appointments,
    COUNT(*) FILTER (WHERE status = 'finalizado') as appointments_finalizados,
    SUM(
        COALESCE(
            (SELECT SUM(duration_minutes) FROM appointment_services WHERE appointment_id = a.id),
            60
        )
    ) FILTER (WHERE status = 'finalizado') / 60.0 as total_horas_ocupadas
FROM appointments a
WHERE a.user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3'
    AND a.date >= CURRENT_DATE - INTERVAL '30 days'
    AND a.date <= CURRENT_DATE;

SELECT '=== PARTE 4.6: CÁLCULO FINAL OCUPAÇÃO ===' as secao;

WITH periodo AS (
    SELECT 
        CURRENT_DATE - INTERVAL '30 days' as start_date,
        CURRENT_DATE as end_date
),
horas_disponiveis AS (
    SELECT 
        SUM(
            CASE 
                WHEN sh.is_open THEN 
                    (EXTRACT(EPOCH FROM (sh.close_time - sh.open_time)) / 3600) * 
                    (SELECT COUNT(*) FROM generate_series(
                        (SELECT start_date FROM periodo),
                        (SELECT end_date FROM periodo),
                        '1 day'::interval
                    ) d WHERE EXTRACT(DOW FROM d) = sh.weekday)
                ELSE 0 
            END
        ) * (SELECT COUNT(*) FROM staff WHERE user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3' AND ativo = true) as total
    FROM salon_hours sh
    WHERE sh.user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3'
),
horas_ocupadas AS (
    SELECT 
        SUM(
            COALESCE(
                (SELECT SUM(duration_minutes) FROM appointment_services WHERE appointment_id = a.id),
                60
            )
        ) / 60.0 as total
    FROM appointments a
    WHERE a.user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3'
        AND a.date >= (SELECT start_date FROM periodo)
        AND a.date <= (SELECT end_date FROM periodo)
        AND a.status = 'finalizado'
)
SELECT 
    (SELECT total FROM horas_disponiveis) as horas_disponiveis,
    (SELECT total FROM horas_ocupadas) as horas_ocupadas,
    CASE 
        WHEN (SELECT total FROM horas_disponiveis) > 0 THEN
            ((SELECT total FROM horas_ocupadas) / (SELECT total FROM horas_disponiveis)) * 100
        ELSE 0
    END as taxa_ocupacao_percentual;

SELECT '=== PARTE 4.7: SAMPLE DE APPOINTMENTS COM DURAÇÕES ===' as secao;

SELECT 
    a.id,
    a.date,
    a.start_time,
    a.status,
    a.client_name,
    (SELECT COUNT(*) FROM appointment_services WHERE appointment_id = a.id) as num_services,
    (SELECT SUM(duration_minutes) FROM appointment_services WHERE appointment_id = a.id) as total_duracao_minutos
FROM appointments a
WHERE a.user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3'
    AND a.date >= CURRENT_DATE - INTERVAL '30 days'
ORDER BY a.date DESC, a.start_time DESC
LIMIT 10;

-- ============================================================================
-- PARTE 5: VERIFICAR ESTRUTURA DOS DADOS
-- ============================================================================
SELECT '=== PARTE 5.1: APPOINTMENTS POR STATUS (30 dias) ===' as secao;

SELECT 
    status,
    COUNT(*) as quantidade
FROM appointments
WHERE user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3'
    AND date >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY status
ORDER BY quantidade DESC;

SELECT '=== PARTE 5.2: MÉTODOS DE PAGAMENTO (appointments finalizados) ===' as secao;

SELECT 
    payment_method,
    COUNT(*) as quantidade,
    SUM(service_revenue_price) as receita_total
FROM appointments
WHERE user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3'
    AND date >= CURRENT_DATE - INTERVAL '30 days'
    AND status = 'finalizado'
GROUP BY payment_method
ORDER BY quantidade DESC;

SELECT '=== PARTE 5.3: TOP SERVICES (por appointment_services) ===' as secao;

SELECT 
    aps.service_name,
    aps.category,
    COUNT(*) as quantidade,
    SUM(aps.unit_price) as receita_total,
    AVG(aps.unit_price) as preco_medio
FROM appointment_services aps
JOIN appointments a ON a.id = aps.appointment_id
WHERE a.user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3'
    AND a.date >= CURRENT_DATE - INTERVAL '30 days'
    AND a.status = 'finalizado'
GROUP BY aps.service_name, aps.category
ORDER BY quantidade DESC
LIMIT 10;

SELECT '=== FIM DO DIAGNÓSTICO ===' as secao;
