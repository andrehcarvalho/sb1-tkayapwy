-- EXECUTE ISSO NO SUPABASE PARA CORRIGIR A OCUPAÇÃO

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
            COUNT(*) as appointment_count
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
    occupancy_calc AS (
        SELECT 
            -- Horas disponíveis: soma de horários abertos * dias no período * quantidade de staff ativo
            SUM(
                CASE 
                    WHEN sh.is_open THEN 
                        (EXTRACT(EPOCH FROM (sh.close_time - sh.open_time)) / 3600) * 
                        (SELECT COUNT(*) FROM generate_series(p_start_date, p_end_date, '1 day'::interval) d 
                         WHERE EXTRACT(DOW FROM d) = sh.weekday)
                    ELSE 0 
                END
            ) * (SELECT COUNT(*) FROM staff WHERE user_id = p_user_id AND ativo = true) as available_hours,
            
            -- Horas ocupadas: soma da duração real dos agendamentos finalizados
            (
                SELECT COALESCE(SUM(
                    COALESCE(
                        (SELECT SUM(duration_minutes) FROM appointment_services WHERE appointment_id = a.id),
                        60
                    )
                ), 0) / 60.0
                FROM appointments a
                WHERE a.user_id = p_user_id
                    AND a.date >= p_start_date
                    AND a.date <= p_end_date
                    AND a.status = 'finalizado'
            ) as booked_hours
        FROM salon_hours sh
        WHERE sh.user_id = p_user_id
    )
    SELECT 
        ast.revenue,
        ast.appointment_count,
        ncc.count,
        CASE 
            WHEN ast.appointment_count > 0 THEN ast.revenue / ast.appointment_count 
            ELSE 0 
        END,
        CASE 
            WHEN oc.available_hours > 0 THEN (oc.booked_hours / oc.available_hours) * 100
            ELSE 0 
        END
    FROM appointment_stats ast, new_clients_count ncc, occupancy_calc oc;
END;
$$ LANGUAGE plpgsql;
