/*
  ============================================================
  BACKUP SIMPLES E FUNCIONAL DAS POLICIES
  ============================================================
  
  Execute este script e salve o resultado completo.
*/

-- Lista todas as policies com detalhes
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles::text as roles,
  cmd,
  qual as using_clause,
  with_check as with_check_clause
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- Agora gera os comandos de recriação
SELECT 
  tablename || ' | ' || policyname || ':
  
CREATE POLICY "' || policyname || '"
  ON ' || tablename ||
  ' FOR ' || cmd ||
  CASE WHEN roles::text != '{}'::text 
    THEN ' TO ' || array_to_string(roles, ', ')
    ELSE ' TO authenticated'
  END ||
  CASE WHEN qual IS NOT NULL 
    THEN E'\n  USING (' || qual || ')'
    ELSE ''
  END ||
  CASE WHEN with_check IS NOT NULL 
    THEN E'\n  WITH CHECK (' || with_check || ')'
    ELSE ''
  END || ';
' as policy_recreation_sql
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
