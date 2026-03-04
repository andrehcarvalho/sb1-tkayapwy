-- ============================================
-- SCRIPT DE VALIDAÇÃO: requires_confirmation
-- ============================================
-- Execute este script DEPOIS de aplicar a migration
-- para verificar que tudo está configurado corretamente

-- 1. Verificar o DEFAULT atual da coluna
SELECT 
    column_name,
    column_default,
    is_nullable,
    data_type
FROM information_schema.columns
WHERE table_name = 'appointments' 
    AND column_name = 'requires_confirmation';

-- Resultado esperado:
-- column_default deve ser: true
-- is_nullable deve ser: NO
-- data_type deve ser: boolean

-- 2. Verificar se há comentário na coluna
SELECT 
    c.column_name,
    pgd.description
FROM pg_catalog.pg_statio_all_tables AS st
INNER JOIN pg_catalog.pg_description pgd ON (pgd.objoid = st.relid)
INNER JOIN information_schema.columns c ON (
    pgd.objsubid = c.ordinal_position
    AND c.table_schema = st.schemaname
    AND c.table_name = st.relname
)
WHERE c.table_name = 'appointments' 
    AND c.column_name = 'requires_confirmation';

-- 3. Teste: Inserir um appointment de teste e verificar o valor default
-- ATENÇÃO: Este INSERT vai FALHAR propositalmente porque faltam campos obrigatórios
-- O objetivo é apenas ver se o DEFAULT está funcionando
-- Descomente as linhas abaixo apenas se quiser testar:

/*
BEGIN;
INSERT INTO appointments (user_id, client_name, date, start_time, end_time, professional_name, category)
VALUES (
    (SELECT id FROM profiles LIMIT 1),  -- pega um user_id válido
    'TESTE - DELETAR',
    CURRENT_DATE,
    '10:00:00',
    '11:00:00',
    'TESTE',
    'TESTE'
) RETURNING id, requires_confirmation;
-- Se o DEFAULT estiver correto, requires_confirmation deve ser TRUE
ROLLBACK;  -- Desfaz o teste
*/

-- 4. Verificar appointments recentes criados após a migration
SELECT 
    id,
    client_name,
    date,
    status,
    requires_confirmation,
    created_at
FROM appointments
WHERE created_at > NOW() - INTERVAL '1 hour'
ORDER BY created_at DESC
LIMIT 10;

