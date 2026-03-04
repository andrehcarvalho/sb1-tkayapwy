-- =====================================================
-- TESTE 1: Configuração de Turnos dos Profissionais
-- =====================================================
-- Mostra quais profissionais têm turnos individuais configurados
-- Esperado: Profissionais com turnos trabalham nesses horários independente do salão

SELECT
  s.nome as staff_name,
  CASE ss.weekday
    WHEN 0 THEN 'Domingo'
    WHEN 1 THEN 'Segunda'
    WHEN 2 THEN 'Terça'
    WHEN 3 THEN 'Quarta'
    WHEN 4 THEN 'Quinta'
    WHEN 5 THEN 'Sexta'
    WHEN 6 THEN 'Sábado'
  END as day_name,
  ss.start_time,
  ss.end_time,
  EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 3600.0 as hours_per_day
FROM staff s
LEFT JOIN staff_shifts ss ON s.id = ss.staff_id
WHERE s.user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3'
  AND s.ativo = true
ORDER BY s.nome, ss.weekday;

-- =====================================================
-- TESTE 2: Bloqueios de Folga (Últimos 30 dias)
-- =====================================================
-- Mostra bloqueios ativos e recentes
-- Esperado: Esses períodos reduzem as horas disponíveis

SELECT
  s.nome as staff_name,
  sto.starts_at,
  sto.ends_at,
  sto.reason,
  EXTRACT(EPOCH FROM (sto.ends_at - sto.starts_at)) / 3600.0 as total_hours_blocked
FROM staff s
INNER JOIN staff_time_off sto ON s.id = sto.staff_id
WHERE s.user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3'
  AND sto.ends_at >= CURRENT_DATE - interval '30 days'
ORDER BY sto.starts_at DESC;

-- =====================================================
-- TESTE 3: Comparação Horário Salão vs Turnos
-- =====================================================
-- Identifica profissionais com horários diferentes do salão

WITH salon_total AS (
  SELECT
    weekday,
    CASE
      WHEN is_open AND open_time IS NOT NULL AND close_time IS NOT NULL
      THEN EXTRACT(EPOCH FROM (close_time - open_time)) / 3600.0
      ELSE 0
    END as salon_hours
  FROM salon_hours
  WHERE user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3'
),
staff_total AS (
  SELECT
    s.nome,
    ss.weekday,
    EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 3600.0 as shift_hours
  FROM staff s
  INNER JOIN staff_shifts ss ON s.id = ss.staff_id
  WHERE s.user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3'
    AND s.ativo = true
)
SELECT
  CASE st.weekday
    WHEN 0 THEN 'Domingo'
    WHEN 1 THEN 'Segunda'
    WHEN 2 THEN 'Terça'
    WHEN 3 THEN 'Quarta'
    WHEN 4 THEN 'Quinta'
    WHEN 5 THEN 'Sexta'
    WHEN 6 THEN 'Sábado'
  END as day_name,
  st.nome as staff_name,
  st.shift_hours as staff_shift_hours,
  sa.salon_hours as salon_hours,
  CASE
    WHEN st.shift_hours != sa.salon_hours
    THEN 'DIFFERENT - Using staff shift'
    ELSE 'Same as salon'
  END as comparison
FROM staff_total st
LEFT JOIN salon_total sa ON st.weekday = sa.weekday
ORDER BY st.weekday, st.nome;

-- =====================================================
-- TESTE 4: Performance Individual (Últimos 30 dias)
-- =====================================================
-- Testa performance considerando folgas
-- Esperado: Profissionais com folga têm taxa de ocupação reduzida

SELECT
  staff_name,
  total_revenue,
  appointment_count,
  avg_ticket,
  occupancy_rate,
  CASE
    WHEN occupancy_rate > 100 THEN 'ERROR: Rate over 100%'
    WHEN occupancy_rate < 0 THEN 'ERROR: Negative rate'
    ELSE 'OK'
  END as validation
FROM get_staff_performance(
  'b972e0f4-0908-4dc2-9397-10dc48b294c3'::uuid,
  CURRENT_DATE - interval '30 days',
  CURRENT_DATE
)
ORDER BY occupancy_rate DESC;

-- =====================================================
-- TESTE 5: Ocupação Semanal (Últimos 7 dias)
-- =====================================================
-- Testa ocupação semanal considerando bloqueios
-- Esperado: Dias com folgas têm menos horas disponíveis

SELECT
  day_name,
  available_hours,
  booked_hours,
  occupancy_rate,
  appointment_count,
  CASE
    WHEN occupancy_rate > 100 THEN 'ERROR: Rate over 100%'
    WHEN occupancy_rate < 0 THEN 'ERROR: Negative rate'
    WHEN available_hours < 0 THEN 'ERROR: Negative hours'
    ELSE 'OK'
  END as validation
FROM get_weekly_occupancy(
  'b972e0f4-0908-4dc2-9397-10dc48b294c3'::uuid,
  CURRENT_DATE - interval '7 days',
  CURRENT_DATE
)
ORDER BY day_of_week;

-- =====================================================
-- TESTE 6: Impacto Detalhado de Bloqueios
-- =====================================================
-- Mostra como bloqueios reduzem horas por dia

WITH date_range AS (
  SELECT
    generate_series(
      CURRENT_DATE - interval '30 days',
      CURRENT_DATE,
      '1 day'::interval
    )::date as day
),
staff_list AS (
  SELECT id, nome
  FROM staff
  WHERE user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3'
    AND ativo = true
),
blocked_days AS (
  SELECT
    sl.id as staff_id,
    sl.nome,
    dr.day,
    sto.starts_at,
    sto.ends_at,
    EXTRACT(EPOCH FROM (
      LEAST(sto.ends_at, (dr.day + interval '1 day')::timestamptz) -
      GREATEST(sto.starts_at, dr.day::timestamptz)
    )) / 3600.0 as hours_blocked
  FROM staff_list sl
  CROSS JOIN date_range dr
  LEFT JOIN staff_time_off sto ON sl.id = sto.staff_id
    AND dr.day::timestamptz >= sto.starts_at::date
    AND dr.day::timestamptz <= sto.ends_at::date
  WHERE sto.id IS NOT NULL
)
SELECT
  nome as staff_name,
  day,
  hours_blocked,
  starts_at,
  ends_at
FROM blocked_days
WHERE hours_blocked > 0
ORDER BY day DESC, nome;

-- =====================================================
-- TESTE 7: Profissionais Trabalhando em Dias Fechados
-- =====================================================
-- Verifica que profissionais com turnos trabalham mesmo quando salão está fechado

WITH staff_on_closed_days AS (
  SELECT
    s.nome,
    CASE sh.weekday
      WHEN 0 THEN 'Domingo'
      WHEN 1 THEN 'Segunda'
      WHEN 2 THEN 'Terça'
      WHEN 3 THEN 'Quarta'
      WHEN 4 THEN 'Quinta'
      WHEN 5 THEN 'Sexta'
      WHEN 6 THEN 'Sábado'
    END as day_name,
    sh.is_open as salon_open,
    CASE
      WHEN ss.start_time IS NOT NULL
      THEN EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 3600.0
      ELSE 0
    END as staff_hours
  FROM staff s
  CROSS JOIN salon_hours sh
  LEFT JOIN staff_shifts ss ON s.id = ss.staff_id AND sh.weekday = ss.weekday
  WHERE s.user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3'
    AND sh.user_id = 'b972e0f4-0908-4dc2-9397-10dc48b294c3'
    AND s.ativo = true
    AND sh.is_open = false
    AND ss.start_time IS NOT NULL
)
SELECT
  nome as staff_name,
  day_name,
  'Salon CLOSED but staff has shift' as scenario,
  staff_hours
FROM staff_on_closed_days
WHERE staff_hours > 0;

-- =====================================================
-- Guia de Resultados Esperados
-- =====================================================
/*
TESTE 1: Deve mostrar todos os turnos configurados
  - Profissionais sem turnos aparecem com valores NULL
  - Profissionais com turnos trabalham nesses horários específicos

TESTE 2: Deve mostrar todos os bloqueios de folga
  - Últimos 30 dias até hoje
  - Cada bloqueio reduz horas disponíveis

TESTE 3: Deve destacar diferenças
  - Profissionais com turnos customizados mostram "DIFFERENT"
  - Eles trabalham independente dos horários do salão

TESTE 4: Deve mostrar taxas de ocupação ≤ 100%
  - Todas as validações devem mostrar "OK"
  - Profissionais com folga recente têm taxas menores

TESTE 5: Deve mostrar ocupação semanal realista
  - Todas as validações devem mostrar "OK"
  - Dias com bloqueios têm menos available_hours

TESTE 6: Deve detalhar impacto exato das folgas
  - Mostra quais dias cada profissional estava bloqueado
  - Mostra horas exatas bloqueadas por dia

TESTE 7: Deve mostrar profissionais trabalhando em dias fechados
  - Confirma que turnos funcionam independente de salon_hours.is_open
  - Essas horas contam para cálculo de ocupação
*/
