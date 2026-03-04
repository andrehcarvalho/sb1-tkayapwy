-- DEBUG OCUPAÇÃO: Cálculo manual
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
