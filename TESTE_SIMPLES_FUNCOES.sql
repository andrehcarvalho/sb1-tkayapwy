-- =====================================================
-- TESTE SIMPLES DAS FUNÇÕES
-- =====================================================

-- Pegar o primeiro user_id da tabela staff_shifts
WITH primeiro_usuario AS (
  SELECT DISTINCT user_id FROM staff_shifts LIMIT 1
)
SELECT 
  'User ID encontrado' as info,
  user_id::text
FROM primeiro_usuario;

-- Testar get_weekly_occupancy
WITH primeiro_usuario AS (
  SELECT DISTINCT user_id FROM staff_shifts LIMIT 1
)
SELECT 
  'get_weekly_occupancy' as funcao,
  day_of_week,
  day_name,
  available_hours,
  booked_hours,
  occupancy_rate,
  appointment_count
FROM primeiro_usuario,
LATERAL get_weekly_occupancy(
  primeiro_usuario.user_id,
  CURRENT_DATE - INTERVAL '30 days',
  CURRENT_DATE
);

-- Testar get_staff_performance
WITH primeiro_usuario AS (
  SELECT DISTINCT user_id FROM staff_shifts LIMIT 1
)
SELECT 
  'get_staff_performance' as funcao,
  staff_id,
  staff_name,
  total_revenue,
  appointment_count,
  avg_ticket,
  occupancy_rate
FROM primeiro_usuario,
LATERAL get_staff_performance(
  primeiro_usuario.user_id,
  CURRENT_DATE - INTERVAL '30 days',
  CURRENT_DATE
);
