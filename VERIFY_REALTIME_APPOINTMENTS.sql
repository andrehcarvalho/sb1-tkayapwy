-- Verify that appointments table is in supabase_realtime publication
-- Run this query in Supabase SQL Editor to confirm the migration worked

-- 1. Check if supabase_realtime publication exists
SELECT
  pubname as "Publication Name",
  pubowner::regrole as "Owner"
FROM pg_publication
WHERE pubname = 'supabase_realtime';

-- 2. List all tables in the supabase_realtime publication
SELECT
  schemaname as "Schema",
  tablename as "Table Name"
FROM pg_publication_tables
WHERE pubname = 'supabase_realtime'
ORDER BY schemaname, tablename;

-- 3. Check specifically if appointments is in the publication
SELECT
  CASE
    WHEN EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'appointments'
    ) THEN '✅ appointments table IS in supabase_realtime publication'
    ELSE '❌ appointments table IS NOT in supabase_realtime publication'
  END as "Realtime Status";
