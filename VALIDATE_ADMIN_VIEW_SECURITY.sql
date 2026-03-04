-- ============================================================================
-- SCRIPT DE VALIDAÇÃO - Segurança da admin_users_view
-- ============================================================================
-- Execute este script para validar que as permissões estão corretas
-- após aplicar a migration de segurança
-- ============================================================================

-- 1. Verificar permissões na view
SELECT
  'admin_users_view permissions' as check_type,
  grantee,
  privilege_type,
  is_grantable
FROM information_schema.table_privileges
WHERE table_schema = 'public'
  AND table_name = 'admin_users_view'
ORDER BY grantee, privilege_type;

-- Resultado esperado:
-- Apenas 'postgres' deve ter SELECT
-- anon, authenticated e public NÃO devem aparecer

-- ============================================================================

-- 2. Verificar permissões na função get_admin_users
SELECT
  'get_admin_users() permissions' as check_type,
  routine_name,
  routine_type,
  security_type
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name = 'get_admin_users';

-- Resultado esperado:
-- security_type deve ser 'DEFINER'

-- ============================================================================

-- 3. Testar acesso direto à view (deve FALHAR para authenticated)
-- IMPORTANTE: Este teste só funciona se você estiver logado como usuário authenticated
-- Se você está como postgres/service_role, não vai falhar

-- Descomente a linha abaixo para testar:
-- SELECT * FROM admin_users_view LIMIT 1;
-- Resultado esperado: ERROR: permission denied for view admin_users_view

-- ============================================================================

-- 4. Testar acesso via função (deve FUNCIONAR apenas para admins)
SELECT
  'Function test' as check_type,
  COUNT(*) as total_users_visible
FROM get_admin_users();

-- Resultado esperado:
-- Se você é admin: retorna número total de usuários
-- Se você NÃO é admin: retorna 0

-- ============================================================================

-- 5. Verificar estrutura da tabela admin_accounts
SELECT
  'admin_accounts validation' as check_type,
  COUNT(*) as total_admins
FROM admin_accounts;

-- Resultado esperado: Número de contas admin configuradas

-- ============================================================================

-- 6. Validar que sua conta está como admin (opcional)
-- Substitua 'SEU_EMAIL_AQUI' pelo seu email
-- SELECT
--   'Your admin status' as check_type,
--   email,
--   is_admin,
--   created_at
-- FROM admin_accounts
-- WHERE email = 'SEU_EMAIL_AQUI';

-- Resultado esperado: is_admin = true

-- ============================================================================
-- RESUMO DO QUE FOI IMPLEMENTADO:
-- ============================================================================
--
-- ANTES:
-- - Qualquer usuário authenticated podia fazer: SELECT * FROM admin_users_view
-- - Risco de exposição de dados sensíveis (emails, logins, assinaturas)
--
-- DEPOIS:
-- - admin_users_view: Acesso BLOQUEADO para anon, authenticated e public
-- - admin_users_view: Acesso permitido APENAS para postgres (função SECURITY DEFINER)
-- - get_admin_users(): Validação de admin status antes de retornar dados
-- - Código da aplicação: ZERO mudanças (já usava a função)
--
-- IMPACTO:
-- - Zero downtime
-- - Funcionalidade admin continua igual
-- - Segurança aumentada significativamente
--
-- ============================================================================
