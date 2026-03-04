-- =====================================================
-- RESETAR TRIAL - SQL CORRETO
-- =====================================================
-- O trial é calculado pela data de criação do usuário
-- em auth.users (não em profiles)
-- =====================================================

-- OPÇÃO 1: Por email (RECOMENDADO)
-- Substitua 'seuemail@teste.com' pelo email da conta

UPDATE auth.users 
SET 
  created_at = NOW(),
  updated_at = NOW()
WHERE email = 'seuemail@teste.com';

-- Também atualizar o profiles para consistência
UPDATE profiles 
SET 
  created_at = NOW(),
  updated_at = NOW()
WHERE email = 'seuemail@teste.com';

-- =====================================================

-- OPÇÃO 2: Se não souber o email, liste as contas:

SELECT 
  email, 
  created_at,
  created_at + INTERVAL '7 days' as trial_ends,
  NOW() > (created_at + INTERVAL '7 days') as expired
FROM auth.users 
ORDER BY created_at DESC 
LIMIT 10;

-- =====================================================

-- OPÇÃO 3: Resetar todas as contas de teste de uma vez

UPDATE auth.users 
SET 
  created_at = NOW(),
  updated_at = NOW()
WHERE email LIKE '%teste%' OR email LIKE '%test%';

UPDATE profiles 
SET 
  created_at = NOW(),
  updated_at = NOW()
WHERE email LIKE '%teste%' OR email LIKE '%test%';

-- =====================================================

-- VERIFICAR após executar:

SELECT 
  email,
  created_at,
  created_at + INTERVAL '7 days' as trial_ends,
  EXTRACT(day FROM (created_at + INTERVAL '7 days' - NOW())) as dias_restantes,
  NOW() < (created_at + INTERVAL '7 days') as trial_ativo
FROM auth.users 
WHERE email = 'seuemail@teste.com';

-- =====================================================
-- RESULTADO ESPERADO:
-- - created_at: data/hora de agora
-- - trial_ends: hoje + 7 dias
-- - dias_restantes: ~7
-- - trial_ativo: true
-- =====================================================

-- IMPORTANTE: Após executar, faça LOGOUT e LOGIN novamente!
-- =====================================================
