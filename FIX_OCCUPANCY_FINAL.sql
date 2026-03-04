-- ==========================================
-- CORREÇÃO FINAL - OCUPAÇÃO INDIVIDUAL POR PROFISSIONAL
-- ==========================================

-- 1. CORRIGIR get_weekly_occupancy
-- Calcula ocupação POR DIA DA SEMANA (não por profissional)
DROP FUNCTION IF EXISTS get_weekly_occupancy(uuid, date, date);

CREATE OR REPLACE FUNCTION get_weekly_occupancy(
    p_user_id UUID,
    p_start_date DATE,
    p_end_date DATE
)
RETURNS TABLE(
    day_of_week INTEGER,
    day_name TEXT,
    available_hours NUMERIC,
    booked_hours NUMERIC,
    occupancy_rate NUMERIC,
    appointment_count BIGINT
) AS $$
BEGIN
    RETURN QUERY
    WITH days_in_period AS (
        SELECT 
            EXTRACT(DOW FROM d)::INTEGER as dow,
            COUNT(*) as days_count
        FROM generate_series(p_start_date, p_end_date, '1 day'::interval) d
        GROUP BY EXTRACT(DOW FROM d)
    ),
    salon_schedule AS (
        SELECT 
            sh.weekday,
            CASE 
                WHEN sh.is_open THEN EXTRACT(EPOCH FROM (sh.close_time - sh.open_time)) / 3600
                ELSE 0 
            END as hours_per_day
        FROM salon_hours sh
        WHERE sh.user_id = p_user_id
    ),
    appointments_by_dow AS (
        SELECT 
            EXTRACT(DOW FROM a.date)::INTEGER as dow,
            COUNT(*) as apt_count,
            SUM(
                COALESCE(
                    (SELECT SUM(duration_minutes) FROM appointment_services WHERE appointment_id = a.id),
                    60
                )
            ) / 60.0 as total_hours
        FROM appointments a
        WHERE a.user_id = p_user_id
            AND a.date >= p_start_date
            AND a.date <= p_end_date
            AND a.status = 'finalizado'
        GROUP BY EXTRACT(DOW FROM a.date)
    )
    SELECT 
        d.dow::INTEGER,
        CASE d.dow
            WHEN 0 THEN 'Domingo'
            WHEN 1 THEN 'Segunda'
            WHEN 2 THEN 'Terça'
            WHEN 3 THEN 'Quarta'
            WHEN 4 THEN 'Quinta'
            WHEN 5 THEN 'Sexta'
            WHEN 6 THEN 'Sábado'
        END,
        (ss.hours_per_day * d.days_count)::NUMERIC as avail_hours,
        COALESCE(ab.total_hours, 0)::NUMERIC as book_hours,
        CASE 
            WHEN (ss.hours_per_day * d.days_count) > 0 
            THEN (COALESCE(ab.total_hours, 0) / (ss.hours_per_day * d.days_count) * 100)::NUMERIC
            ELSE 0 
        END,
        COALESCE(ab.apt_count, 0)::BIGINT
    FROM days_in_period d
    LEFT JOIN salon_schedule ss ON ss.weekday = d.dow
    LEFT JOIN appointments_by_dow ab ON ab.dow = d.dow
    ORDER BY d.dow;
END;
$$ LANGUAGE plpgsql;

-- 2. CORRIGIR get_staff_performance
-- Calcula ocupação INDIVIDUAL de cada profissional
DROP FUNCTION IF EXISTS get_staff_performance(uuid, date, date);

CREATE OR REPLACE FUNCTION get_staff_performance(
    p_user_id UUID,
    p_start_date DATE,
    p_end_date DATE
)
RETURNS TABLE(
    staff_id UUID,
    staff_name TEXT,
    total_revenue NUMERIC,
    appointment_count BIGINT,
    avg_ticket NUMERIC,
    occupancy_rate NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    WITH staff_list AS (
        SELECT id, name
        FROM staff
        WHERE user_id = p_user_id AND ativo = true
    ),
    staff_appointments AS (
        SELECT 
            s.id as staff_id,
            s.name as staff_name,
            COUNT(a.id) as apt_count,
            COALESCE(SUM(a.total), 0) as revenue,
            SUM(
                COALESCE(
                    (SELECT SUM(duration_minutes) FROM appointment_services WHERE appointment_id = a.id),
                    60
                )
            ) / 60.0 as worked_hours
        FROM staff_list s
        LEFT JOIN appointments a ON 
            a.user_id = p_user_id 
            AND a.staff_name = s.name
            AND a.date >= p_start_date
            AND a.date <= p_end_date
            AND a.status = 'finalizado'
        GROUP BY s.id, s.name
    ),
    available_hours_calc AS (
        SELECT 
            SUM(
                CASE 
                    WHEN sh.is_open THEN 
                        (EXTRACT(EPOCH FROM (sh.close_time - sh.open_time)) / 3600) * 
                        (SELECT COUNT(*) FROM generate_series(p_start_date, p_end_date, '1 day'::interval) d 
                         WHERE EXTRACT(DOW FROM d) = sh.weekday)
                    ELSE 0 
                END
            ) as total_available_hours
        FROM salon_hours sh
        WHERE sh.user_id = p_user_id
    )
    SELECT 
        sa.staff_id,
        sa.staff_name,
        sa.revenue::NUMERIC,
        sa.apt_count::BIGINT,
        CASE 
            WHEN sa.apt_count > 0 THEN (sa.revenue / sa.apt_count)::NUMERIC
            ELSE 0 
        END,
        CASE 
            WHEN ah.total_available_hours > 0 
            THEN ((sa.worked_hours / ah.total_available_hours) * 100)::NUMERIC
            ELSE 0 
        END
    FROM staff_appointments sa
    CROSS JOIN available_hours_calc ah
    WHERE sa.apt_count > 0  -- Só mostra profissionais que trabalharam
    ORDER BY sa.revenue DESC;
END;
$$ LANGUAGE plpgsql;

-- 3. CORRIGIR get_dashboard_kpis
-- Taxa de ocupação GLOBAL (média de todos os profissionais)
DROP FUNCTION IF EXISTS get_dashboard_kpis(uuid, date, date);

CREATE OR REPLACE FUNCTION get_dashboard_kpis(
    p_user_id UUID,
    p_start_date DATE,
    p_end_date DATE
)
RETURNS TABLE(
    totalRevenue NUMERIC,
    totalAppointments BIGINT,
    newClients BIGINT,
    avgTicket NUMERIC,
    occupancyRate NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    WITH appointment_stats AS (
        SELECT 
            COALESCE(SUM(a.total), 0) as revenue,
            COUNT(*) as appointment_count,
            SUM(
                COALESCE(
                    (SELECT SUM(duration_minutes) FROM appointment_services WHERE appointment_id = a.id),
                    60
                )
            ) / 60.0 as total_worked_hours
        FROM appointments a
        WHERE a.user_id = p_user_id
            AND a.date >= p_start_date
            AND a.date <= p_end_date
            AND a.status = 'finalizado'
    ),
    new_clients_count AS (
        SELECT COUNT(DISTINCT c.id) as count
        FROM clients c
        WHERE c.user_id = p_user_id
            AND c.created_at::date >= p_start_date
            AND c.created_at::date <= p_end_date
    ),
    available_hours_calc AS (
        SELECT 
            SUM(
                CASE 
                    WHEN sh.is_open THEN 
                        (EXTRACT(EPOCH FROM (sh.close_time - sh.open_time)) / 3600) * 
                        (SELECT COUNT(*) FROM generate_series(p_start_date, p_end_date, '1 day'::interval) d 
                         WHERE EXTRACT(DOW FROM d) = sh.weekday)
                    ELSE 0 
                END
            ) as total_hours
        FROM salon_hours sh
        WHERE sh.user_id = p_user_id
    )
    SELECT 
        ast.revenue::NUMERIC,
        ast.appointment_count::BIGINT,
        ncc.count::BIGINT,
        CASE 
            WHEN ast.appointment_count > 0 THEN (ast.revenue / ast.appointment_count)::NUMERIC
            ELSE 0 
        END,
        CASE 
            WHEN ah.total_hours > 0 THEN ((ast.total_worked_hours / ah.total_hours) * 100)::NUMERIC
            ELSE 0 
        END
    FROM appointment_stats ast, new_clients_count ncc, available_hours_calc ah;
END;
$$ LANGUAGE plpgsql;

-- Testar as funções
SELECT '=== TESTE get_dashboard_kpis ===' as teste;
SELECT * FROM get_dashboard_kpis(
    '2be0e121-0462-47b3-a5af-d4db14f97d82',
    '2024-10-01',
    '2024-10-31'
);

SELECT '=== TESTE get_weekly_occupancy ===' as teste;
SELECT * FROM get_weekly_occupancy(
    '2be0e121-0462-47b3-a5af-d4db14f97d82',
    '2024-10-01',
    '2024-10-31'
);

SELECT '=== TESTE get_staff_performance ===' as teste;
SELECT * FROM get_staff_performance(
    '2be0e121-0462-47b3-a5af-d4db14f97d82',
    '2024-10-01',
    '2024-10-31'
);
