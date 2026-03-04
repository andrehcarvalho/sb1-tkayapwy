/*
  ============================================================
  TESTE DA QUERY DE VERIFICAÇÃO DE ADMIN
  ============================================================

  EXECUTE ESTE SCRIPT PRIMEIRO antes de criar qualquer policy!

  Este script testa se a query que verifica se um usuário é admin
  funciona corretamente em diferentes cenários.

  INSTRUÇÕES:
  1. Execute cada SELECT abaixo no Supabase SQL Editor
  2. Verifique os resultados
  3. Apenas prossiga se TODOS os testes passarem
  4. Se algum falhar, NÃO crie as policies
*/

-- ============================================================
-- TESTE 1: Verificar se a coluna is_admin existe
-- ============================================================
SELECT
  'TEST 1: Column is_admin exists' as test_name,
  CASE
    WHEN EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'profiles'
        AND column_name = 'is_admin'
    ) THEN '✓ PASS - Column exists'
    ELSE '✗ FAIL - Column does not exist'
  END as result;

-- ============================================================
-- TESTE 2: Ver valores atuais de is_admin
-- ============================================================
SELECT
  'TEST 2: Current is_admin values' as test_name,
  id,
  COALESCE(is_admin::text, 'NULL') as is_admin_value,
  CASE
    WHEN is_admin = true THEN '✓ TRUE (admin)'
    WHEN is_admin = false THEN '✓ FALSE (normal user)'
    WHEN is_admin IS NULL THEN '⚠ NULL (will be treated as false)'
  END as interpretation
FROM profiles
ORDER BY is_admin DESC NULLS LAST, created_at
LIMIT 10;

-- ============================================================
-- TESTE 3: Testar a query de verificação com seu user_id
-- ============================================================
-- IMPORTANTE: Esta query usa auth.uid() que só funciona em policies
-- Para testar aqui, vamos simular com seu user_id atual

SELECT
  'TEST 3: Admin verification query simulation' as test_name,
  auth.uid() as your_user_id,
  (SELECT is_admin FROM profiles WHERE id = auth.uid()) as is_admin_result,
  CASE
    WHEN (SELECT is_admin FROM profiles WHERE id = auth.uid()) = true
      THEN '✓ You ARE admin'
    WHEN (SELECT is_admin FROM profiles WHERE id = auth.uid()) = false
      THEN '✓ You are NOT admin (normal user)'
    WHEN (SELECT is_admin FROM profiles WHERE id = auth.uid()) IS NULL
      THEN '⚠ is_admin is NULL (treated as NOT admin)'
  END as interpretation;

-- ============================================================
-- TESTE 4: Verificar que a query NUNCA retorna erro
-- ============================================================
SELECT
  'TEST 4: Query error handling' as test_name,
  id,
  (SELECT is_admin FROM profiles WHERE id = p.id) as query_result,
  CASE
    WHEN (SELECT is_admin FROM profiles WHERE id = p.id) = true THEN 'Returns TRUE'
    WHEN (SELECT is_admin FROM profiles WHERE id = p.id) = false THEN 'Returns FALSE'
    WHEN (SELECT is_admin FROM profiles WHERE id = p.id) IS NULL THEN 'Returns NULL (safe)'
  END as behavior
FROM profiles p
LIMIT 5;

-- ============================================================
-- TESTE 5: Testar comparação com true (usada nas policies)
-- ============================================================
SELECT
  'TEST 5: Comparison with true (actual policy logic)' as test_name,
  id,
  is_admin,
  (SELECT is_admin FROM profiles WHERE id = p.id) = true as policy_would_allow,
  CASE
    WHEN (SELECT is_admin FROM profiles WHERE id = p.id) = true
      THEN '✓ Policy ALLOWS (admin access)'
    ELSE '✓ Policy DENIES (no admin access)'
  END as policy_behavior
FROM profiles p
LIMIT 5;

-- ============================================================
-- TESTE 6: Verificar performance da query
-- ============================================================
EXPLAIN ANALYZE
SELECT is_admin
FROM profiles
WHERE id = auth.uid();

-- ============================================================
-- RESUMO DOS TESTES
-- ============================================================
SELECT
  '
  ============================================================
  SUMMARY: All tests completed
  ============================================================

  ✓ If all tests above showed expected results, proceed to:
    02_CREATE_ADMIN_POLICIES.sql

  ✗ If any test failed or showed unexpected behavior:
    DO NOT create policies yet
    Investigate the issue first

  Expected results:
  - TEST 1: Column exists ✓
  - TEST 2: Shows current is_admin values ✓
  - TEST 3: Shows your admin status correctly ✓
  - TEST 4: Query never errors, returns true/false/null ✓
  - TEST 5: Comparison with true works correctly ✓
  - TEST 6: Query uses index scan (fast) ✓

  ============================================================
  ' as instructions;
