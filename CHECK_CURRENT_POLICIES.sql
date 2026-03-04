-- Script para verificar todas as policies atuais no banco de dados

-- 1. Ver todas as policies da tabela profiles
SELECT 
  'PROFILES POLICIES' as table_name,
  policyname,
  cmd as command_type,
  qual as using_expression,
  with_check as with_check_expression
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'profiles'
ORDER BY policyname;

-- 2. Ver todas as policies das outras tabelas críticas
SELECT 
  tablename,
  policyname,
  cmd as command_type
FROM pg_policies
WHERE schemaname = 'public' 
  AND tablename IN ('staff', 'clients', 'appointments', 'sales', 'products', 'services')
ORDER BY tablename, policyname;

-- 3. Verificar se há conflitos na tabela profiles
SELECT 
  'POLICY CONFLICTS CHECK' as check_type,
  policyname,
  cmd,
  permissive
FROM pg_policies
WHERE schemaname = 'public' 
  AND tablename = 'profiles'
  AND cmd = 'SELECT'
ORDER BY policyname;
