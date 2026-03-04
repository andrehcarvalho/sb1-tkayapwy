/*
  ============================================================
  BACKUP DE TODAS AS POLICIES ATUAIS - VERSÃO CORRIGIDA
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
-- BACKUP COMPLETO DE TODAS AS POLICIES
-- ============================================================

-- Cabeçalho do backup
SELECT '-- ============================================';
SELECT '-- POLICIES BACKUP - ' || NOW()::text;
SELECT '-- ============================================';
SELECT '';

-- Gera comandos DROP para todas as policies
SELECT '-- ============================================';
SELECT '-- COMANDOS DROP (para limpar antes de restaurar)';
SELECT '-- ============================================';
SELECT '';

SELECT 
  'DROP POLICY IF EXISTS "' || policyname || '" ON ' || schemaname || '.' || tablename || ';' as backup_sql
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

SELECT '';
SELECT '-- ============================================';
SELECT '-- COMANDOS CREATE (para restaurar policies)';
SELECT '-- ============================================';
SELECT '';

-- Gera comandos CREATE para recriar todas as policies
SELECT 
  '-- Policy: ' || policyname || ' on table ' || tablename as backup_sql
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

SELECT '';

SELECT 
  'CREATE POLICY "' || policyname || '"' ||
  ' ON ' || schemaname || '.' || tablename ||
  ' FOR ' || cmd ||
  CASE 
    WHEN roles::text != '{}'::text THEN ' TO ' || array_to_string(roles, ', ')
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
  ';' as backup_sql
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

SELECT '';
SELECT '-- ============================================';
SELECT '-- BACKUP COMPLETO - ' || NOW()::text;
SELECT '-- Total de policies: ' || COUNT(*)::text FROM pg_policies WHERE schemaname = 'public';
SELECT '-- ============================================';
