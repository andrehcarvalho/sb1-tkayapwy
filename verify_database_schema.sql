-- ============================================================
-- SCRIPT DE VERIFICAÇÃO DO SCHEMA DO SUPABASE
-- ============================================================
-- Execute este script no SQL Editor do Supabase para ver o estado atual

-- 1. Verificar todas as tabelas existentes
SELECT 
    'TABELAS EXISTENTES' as tipo,
    schemaname,
    tablename,
    tableowner
FROM pg_tables 
WHERE schemaname = 'public'
ORDER BY tablename;

-- 2. Verificar colunas da tabela 'sales'
SELECT 
    'COLUNAS: sales' as verificacao,
    column_name,
    data_type,
    column_default,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' 
  AND table_name = 'sales'
ORDER BY ordinal_position;

-- 3. Verificar colunas da tabela 'sale_items'
SELECT 
    'COLUNAS: sale_items' as verificacao,
    column_name,
    data_type,
    column_default,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' 
  AND table_name = 'sale_items'
ORDER BY ordinal_position;

-- 4. Verificar colunas da tabela 'product_purchases'
SELECT 
    'COLUNAS: product_purchases' as verificacao,
    column_name,
    data_type,
    column_default,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' 
  AND table_name = 'product_purchases'
ORDER BY ordinal_position;

-- 5. Verificar colunas da tabela 'purchase_batch_consumption'
SELECT 
    'COLUNAS: purchase_batch_consumption' as verificacao,
    column_name,
    data_type,
    column_default,
    is_nullable
FROM information_schema.columns
WHERE table_schema = 'public' 
  AND table_name = 'purchase_batch_consumption'
ORDER BY ordinal_position;

-- 6. Verificar funções relacionadas a vendas
SELECT 
    'FUNÇÕES' as verificacao,
    routine_name,
    routine_type
FROM information_schema.routines
WHERE routine_schema = 'public'
  AND routine_name LIKE '%sale%'
  OR routine_name LIKE '%fifo%'
ORDER BY routine_name;

-- 7. Verificar constraints da tabela sales
SELECT
    'CONSTRAINTS: sales' as verificacao,
    constraint_name,
    constraint_type
FROM information_schema.table_constraints
WHERE table_schema = 'public'
  AND table_name = 'sales';

-- 8. Verificar se colunas críticas existem
SELECT 
    'VERIFICAÇÃO CRÍTICA' as tipo,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'sales' AND column_name = 'payment_method'
        ) THEN 'OK' ELSE 'FALTA'
    END as payment_method_sales,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'sales' AND column_name = 'payment_status'
        ) THEN 'OK' ELSE 'FALTA'
    END as payment_status_sales,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'sale_items' AND column_name = 'cost_price'
        ) THEN 'OK' ELSE 'FALTA'
    END as cost_price_sale_items,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_name = 'product_purchases' AND column_name = 'quantity_remaining'
        ) THEN 'OK' ELSE 'FALTA'
    END as quantity_remaining_purchases,
    CASE 
        WHEN EXISTS (
            SELECT 1 FROM information_schema.tables 
            WHERE table_name = 'purchase_batch_consumption'
        ) THEN 'OK' ELSE 'FALTA'
    END as purchase_batch_consumption_table;
