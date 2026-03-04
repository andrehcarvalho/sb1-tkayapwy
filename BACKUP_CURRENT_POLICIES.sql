/*
  ============================================================
  BACKUP DE TODAS AS POLICIES ATUAIS
  ============================================================
  
  Este script extrai TODAS as policies atuais do banco de dados
  para que você tenha um backup completo antes de qualquer mudança.
  
  INSTRUÇÕES:
  1. Execute este script no Supabase SQL Editor
  2. Copie TODO o resultado
  3. Salve em um arquivo .sql local
  4. Use este backup para restaurar se algo der errado
*/

-- ============================================================
-- PARTE 1: Lista todas as policies existentes
-- ============================================================
SELECT 
  '-- ============================================' as backup_line
UNION ALL
SELECT '-- POLICIES BACKUP - ' || NOW()::text
UNION ALL
SELECT '-- ============================================'
UNION ALL
SELECT ''
UNION ALL
-- Gera os comandos DROP para todas as policies
SELECT 
  'DROP POLICY IF EXISTS "' || policyname || '" ON ' || schemaname || '.' || tablename || ';'
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- ============================================================
-- PARTE 2: Extrai o código completo de cada policy
-- ============================================================
SELECT 
  '-- ============================================' as backup_line
UNION ALL
SELECT '-- TABLE: ' || tablename || ' | POLICY: ' || policyname
UNION ALL
SELECT '-- Command: ' || cmd || ' | Permissive: ' || permissive
UNION ALL
SELECT '-- ============================================'
UNION ALL
SELECT 
  'CREATE POLICY "' || policyname || '"' ||
  ' ON ' || schemaname || '.' || tablename ||
  ' FOR ' || cmd ||
  CASE 
    WHEN roles IS NOT NULL THEN ' TO ' || array_to_string(roles, ', ')
    ELSE ''
  END ||
  CASE 
    WHEN qual IS NOT NULL THEN E'\n  USING (' || qual || ')'
    ELSE ''
  END ||
  CASE 
    WHEN with_check IS NOT NULL THEN E'\n  WITH CHECK (' || with_check || ')'
    ELSE ''
  END ||
  ';'
UNION ALL
SELECT ''
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- ============================================================
-- PARTE 3: Informações detalhadas de cada policy
-- ============================================================
SELECT 
  E'\n-- ============================================' as info
UNION ALL
SELECT '-- DETAILED POLICY INFORMATION'
UNION ALL
SELECT '-- ============================================'
UNION ALL
SELECT 
  E'\n-- Table: ' || tablename || 
  E'\n-- Policy Name: ' || policyname ||
  E'\n-- Command Type: ' || cmd ||
  E'\n-- Permissive: ' || permissive ||
  E'\n-- Roles: ' || COALESCE(array_to_string(roles, ', '), 'N/A') ||
  E'\n-- USING Expression: ' || COALESCE(qual, 'N/A') ||
  E'\n-- WITH CHECK Expression: ' || COALESCE(with_check, 'N/A') ||
  E'\n'
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- ============================================================
-- PARTE 4: Contagem de policies por tabela
-- ============================================================
SELECT 
  E'\n-- ============================================' as summary
UNION ALL
SELECT '-- SUMMARY: Policies per table'
UNION ALL
SELECT '-- ============================================'
UNION ALL
SELECT 
  '-- Table: ' || tablename || 
  ' | Total Policies: ' || COUNT(*)::text ||
  ' | SELECT: ' || SUM(CASE WHEN cmd = 'SELECT' THEN 1 ELSE 0 END)::text ||
  ' | INSERT: ' || SUM(CASE WHEN cmd = 'INSERT' THEN 1 ELSE 0 END)::text ||
  ' | UPDATE: ' || SUM(CASE WHEN cmd = 'UPDATE' THEN 1 ELSE 0 END)::text ||
  ' | DELETE: ' || SUM(CASE WHEN cmd = 'DELETE' THEN 1 ELSE 0 END)::text
FROM pg_policies
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY tablename;

-- ============================================================
-- PARTE 5: Verificação de RLS ativo
-- ============================================================
SELECT 
  E'\n-- ============================================' as rls_check
UNION ALL
SELECT '-- ROW LEVEL SECURITY STATUS'
UNION ALL
SELECT '-- ============================================'
UNION ALL
SELECT 
  '-- Table: ' || tablename || 
  ' | RLS Enabled: ' || CASE WHEN relrowsecurity THEN 'YES' ELSE 'NO' END ||
  ' | Force RLS: ' || CASE WHEN relforcerowsecurity THEN 'YES' ELSE 'NO' END
FROM pg_class
JOIN pg_namespace ON pg_namespace.oid = pg_class.relnamespace
WHERE nspname = 'public' 
  AND relkind = 'r'
  AND tablename IN (
    SELECT DISTINCT tablename 
    FROM information_schema.tables 
    WHERE table_schema = 'public'
  )
ORDER BY tablename;

-- ============================================================
-- INSTRUÇÕES DE USO DO BACKUP
-- ============================================================
SELECT E'\n\n-- ============================================' as instructions
UNION ALL
SELECT '-- COMO USAR ESTE BACKUP'
UNION ALL
SELECT '-- ============================================'
UNION ALL
SELECT '-- '
UNION ALL
SELECT '-- 1. SALVAR O BACKUP:'
UNION ALL
SELECT '--    Copie todo o resultado deste script'
UNION ALL
SELECT '--    Salve em arquivo: policies_backup_' || TO_CHAR(NOW(), 'YYYYMMDD_HH24MISS') || '.sql'
UNION ALL
SELECT '-- '
UNION ALL
SELECT '-- 2. RESTAURAR POLICIES:'
UNION ALL
SELECT '--    Execute o arquivo salvo no Supabase SQL Editor'
UNION ALL
SELECT '--    Isso vai recriar todas as policies exatamente como estão agora'
UNION ALL
SELECT '-- '
UNION ALL
SELECT '-- 3. VERIFICAR RESTAURAÇÃO:'
UNION ALL
SELECT '--    Execute este script novamente após restaurar'
UNION ALL
SELECT '--    Compare os resultados para confirmar'
UNION ALL
SELECT '-- '
UNION ALL
SELECT '-- ============================================';
