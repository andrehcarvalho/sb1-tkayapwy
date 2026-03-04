-- ============================================================
-- BACKUP MANUAL - Execute cada SELECT separadamente
-- ============================================================

-- 1. Ver todas as policies da tabela PROFILES
SELECT policyname, cmd, qual, with_check 
FROM pg_policies 
WHERE schemaname = 'public' AND tablename = 'profiles';

-- 2. Ver todas as policies da tabela STAFF
SELECT policyname, cmd, qual, with_check 
FROM pg_policies 
WHERE schemaname = 'public' AND tablename = 'staff';

-- 3. Ver todas as policies da tabela CLIENTS
SELECT policyname, cmd, qual, with_check 
FROM pg_policies 
WHERE schemaname = 'public' AND tablename = 'clients';

-- 4. Ver todas as policies da tabela APPOINTMENTS
SELECT policyname, cmd, qual, with_check 
FROM pg_policies 
WHERE schemaname = 'public' AND tablename = 'appointments';

-- 5. Ver todas as policies da tabela SALES
SELECT policyname, cmd, qual, with_check 
FROM pg_policies 
WHERE schemaname = 'public' AND tablename = 'sales';

-- 6. Ver todas as policies da tabela SALE_ITEMS
SELECT policyname, cmd, qual, with_check 
FROM pg_policies 
WHERE schemaname = 'public' AND tablename = 'sale_items';

-- 7. Ver todas as policies da tabela PRODUCTS
SELECT policyname, cmd, qual, with_check 
FROM pg_policies 
WHERE schemaname = 'public' AND tablename = 'products';

-- 8. Ver todas as policies da tabela SERVICES
SELECT policyname, cmd, qual, with_check 
FROM pg_policies 
WHERE schemaname = 'public' AND tablename = 'services';

-- 9. Listar TODAS as tabelas com policies
SELECT DISTINCT tablename, COUNT(*) as num_policies
FROM pg_policies 
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY tablename;

-- 10. Backup completo formatado (copie este resultado todo)
SELECT 
  'Table: ' || tablename || E'\n' ||
  'Policy: ' || policyname || E'\n' ||
  'Command: ' || cmd || E'\n' ||
  'USING: ' || COALESCE(qual, 'N/A') || E'\n' ||
  'WITH CHECK: ' || COALESCE(with_check, 'N/A') || E'\n' ||
  '---'
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
