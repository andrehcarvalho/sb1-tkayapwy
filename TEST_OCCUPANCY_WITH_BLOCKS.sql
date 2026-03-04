/*
  Test Script - Occupancy Rate with Staff Shifts and Time Off Blocks

  This script validates that the occupancy calculations correctly consider:
  1. Individual staff shifts (staff_shifts table)
  2. Time off blocks (staff_time_off table)
  3. Salon hours as fallback when no shifts defined

  PROFILE ID: b972e0f4-0908-4dc2-9397-10dc48b294c3

  Run these queries individually in Supabase SQL Editor:
*/

-- =====================================================
-- Test 1: Check Staff Shifts Configuration
-- =====================================================
-- Shows which staff have individual shifts configured
-- Expected: Staff with shifts work those hours regardless of salon hours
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
-- Test 2: Check Time Off Blocks
-- =====================================================
-- Shows current and upcoming time off blocks
-- Expected: These periods should reduce available hours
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
-- Test 3: Compare Salon Hours vs Staff Shifts
-- =====================================================
-- Shows salon hours and identifies staff working different hours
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
-- Test 4: Staff Performance with Time Off
-- =====================================================
-- Test staff performance for last 30 days
-- Expected: Staff with time off should have reduced available hours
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
-- Test 5: Weekly Occupancy with Blocks
-- =====================================================
-- Test weekly occupancy for last 7 days
-- Expected: Days with more time off blocks should have lower available hours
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
-- Test 6: Detailed Time Off Impact (Last 30 days)
-- =====================================================
-- Shows how time off blocks reduce available hours per staff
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
-- Test 7: Scenario - Staff with Shift on Closed Day
-- =====================================================
-- Verifies that staff with shifts work even when salon is closed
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
-- Expected Results Guide
-- =====================================================
/*
Test 1: Should show all configured staff shifts
  - Staff without shifts will show NULL values
  - Staff with shifts work those specific hours

Test 2: Should show all time off blocks
  - Past 30 days to current date
  - Each block reduces available hours

Test 3: Should highlight differences
  - Staff with custom shifts show "DIFFERENT"
  - These staff work independently of salon hours

Test 4: Should show occupancy rates ≤ 100%
  - All validation columns should show "OK"
  - Staff with recent time off should have lower rates

Test 5: Should show realistic weekly occupancy
  - All validation columns should show "OK"
  - Days with time off blocks have fewer available_hours

Test 6: Should detail exact time off impact
  - Shows which days each staff was blocked
  - Shows exact hours blocked per day

Test 7: Should show staff working on closed days
  - Confirms staff with shifts work regardless of salon_hours.is_open
  - These hours should count toward occupancy calculations
*/
