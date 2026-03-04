-- =====================================================
-- TESTE DAS FUNÇÕES DO DASHBOARD
-- =====================================================
-- Execute este arquivo para testar se as funções
-- corrigidas estão funcionando corretamente
-- =====================================================

-- Substitua 'YOUR_USER_ID' pelo seu user_id real
-- Você pode encontrar seu user_id executando: SELECT auth.uid();

-- =====================================================
-- 1. TESTE: get_dashboard_kpis
-- =====================================================
SELECT 'Testando get_dashboard_kpis...' as test;

SELECT * FROM get_dashboard_kpis(
  auth.uid(),
  '2025-01-01'::date,
  '2025-01-31'::date
);

-- =====================================================
-- 2. TESTE: get_top_services_by_revenue
-- =====================================================
SELECT 'Testando get_top_services_by_revenue...' as test;

SELECT * FROM get_top_services_by_revenue(
  auth.uid(),
  '2025-01-01'::date,
  '2025-01-31'::date,
  5
);

-- =====================================================
-- 3. TESTE: get_occupancy_rate
-- =====================================================
SELECT 'Testando get_occupancy_rate...' as test;

SELECT * FROM get_occupancy_rate(
  auth.uid(),
  '2025-01-01'::date,
  '2025-01-31'::date
);

-- =====================================================
-- 4. TESTE: get_weekly_occupancy
-- =====================================================
SELECT 'Testando get_weekly_occupancy...' as test;

SELECT * FROM get_weekly_occupancy(
  auth.uid(),
  '2025-01-01'::date,
  '2025-01-31'::date
);

-- =====================================================
-- 5. TESTE: get_staff_performance
-- =====================================================
SELECT 'Testando get_staff_performance...' as test;

SELECT * FROM get_staff_performance(
  auth.uid(),
  '2025-01-01'::date,
  '2025-01-31'::date
);

-- =====================================================
-- FIM DOS TESTES
-- =====================================================

SELECT 'Todos os testes concluídos! Se você viu resultados sem erros 42703, está tudo funcionando!' as status;
