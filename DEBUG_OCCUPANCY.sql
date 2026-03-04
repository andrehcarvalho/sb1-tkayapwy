-- VAMOS INVESTIGAR OS DADOS REAIS

-- 1. Verificar salon_hours (horários do salão)
SELECT 
    weekday,
    CASE weekday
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
    EXTRACT(EPOCH FROM (close_time - open_time)) / 3600 as horas_por_dia
FROM salon_hours
WHERE user_id = '2be0e121-0462-47b3-a5af-d4db14f97d82'
ORDER BY weekday;

-- 2. Verificar quantos profissionais ativos
SELECT COUNT(*) as total_profissionais_ativos
FROM staff 
WHERE user_id = '2be0e121-0462-47b3-a5af-d4db14f97d82' 
AND ativo = true;

-- 3. Verificar agendamentos finalizados de Silvelena em outubro
SELECT 
    a.date,
    a.start_time,
    a.client_name,
    COALESCE(
        (SELECT SUM(duration_minutes) FROM appointment_services WHERE appointment_id = a.id),
        60
    ) as duracao_minutos
FROM appointments a
WHERE a.user_id = '2be0e121-0462-47b3-a5af-d4db14f97d82'
    AND a.status = 'finalizado'
    AND a.date >= '2024-10-01'
    AND a.date <= '2024-10-31'
    AND a.staff_name = 'Silvelena Carvalho'
ORDER BY a.date, a.start_time
LIMIT 20;

-- 4. Contar total de horas trabalhadas por Silvelena em outubro
SELECT 
    COUNT(*) as total_agendamentos,
    SUM(
        COALESCE(
            (SELECT SUM(duration_minutes) FROM appointment_services WHERE appointment_id = a.id),
            60
        )
    ) / 60.0 as total_horas_trabalhadas
FROM appointments a
WHERE a.user_id = '2be0e121-0462-47b3-a5af-d4db14f97d82'
    AND a.status = 'finalizado'
    AND a.date >= '2024-10-01'
    AND a.date <= '2024-10-31'
    AND a.staff_name = 'Silvelena Carvalho';

-- 5. Verificar quantos dias úteis em outubro por dia da semana
SELECT 
    EXTRACT(DOW FROM d) as day_of_week,
    CASE EXTRACT(DOW FROM d)
        WHEN 0 THEN 'Domingo'
        WHEN 1 THEN 'Segunda'
        WHEN 2 THEN 'Terça'
        WHEN 3 THEN 'Quarta'
        WHEN 4 THEN 'Quinta'
        WHEN 5 THEN 'Sexta'
        WHEN 6 THEN 'Sábado'
    END as dia_nome,
    COUNT(*) as quantidade_dias
FROM generate_series('2024-10-01'::date, '2024-10-31'::date, '1 day'::interval) d
GROUP BY EXTRACT(DOW FROM d)
ORDER BY EXTRACT(DOW FROM d);
