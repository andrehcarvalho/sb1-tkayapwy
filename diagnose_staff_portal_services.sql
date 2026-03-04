-- ============================================================
-- DIAGNÓSTICO: Por que os serviços não aparecem no Staff Portal
-- ============================================================

-- 1. Verificar se existem serviços cadastrados
SELECT 
    'SERVIÇOS CADASTRADOS' as verificacao,
    COUNT(*) as total_servicos
FROM services;

-- 2. Ver todos os serviços (detalhado)
SELECT 
    'DETALHES DOS SERVIÇOS' as verificacao,
    id,
    name,
    price,
    duration_minutes,
    requires_professional,
    created_at
FROM services
ORDER BY name;

-- 3. Verificar tabela staff_portal_access
SELECT 
    'ACESSOS STAFF PORTAL' as verificacao,
    id,
    user_id,
    pin,
    is_active,
    created_at
FROM staff_portal_access
ORDER BY created_at DESC;

-- 4. Verificar se existe a view staff_portal_services_list
SELECT 
    'VIEW EXISTE?' as verificacao,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.views 
            WHERE table_schema = 'public' 
            AND table_name = 'staff_portal_services_list'
        ) THEN 'SIM' 
        ELSE 'NÃO'
    END as view_existe;

-- 5. Se a view existe, testar o conteúdo dela
SELECT 
    'CONTEÚDO DA VIEW' as verificacao,
    *
FROM staff_portal_services_list
LIMIT 10;

-- 6. Verificar políticas RLS da tabela services
SELECT 
    'POLÍTICAS RLS: services' as verificacao,
    schemaname,
    tablename,
    policyname,
    permissive,
    roles,
    cmd,
    qual,
    with_check
FROM pg_policies
WHERE schemaname = 'public' 
  AND tablename = 'services';

-- 7. Verificar se RLS está habilitado na tabela services
SELECT
    'RLS HABILITADO: services' as verificacao,
    schemaname,
    tablename,
    rowsecurity as rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename = 'services';
