-- =====================================================
-- DEBUG: INVESTIGAR TAXA DE OCUPAÇÃO 672%
-- =====================================================

-- Verificar estrutura da tabela staff_shifts
SELECT 
    column_name, 
    data_type,
    is_nullable
FROM information_schema.columns
WHERE table_name = 'staff_shifts'
ORDER BY ordinal_position;

-- Verificar alguns dados reais de staff_shifts
SELECT 
    id,
    user_id,
    staff_id,
    weekday,
    start_time,
    end_time,
    created_at
FROM staff_shifts
LIMIT 5;

-- Verificar appointments recentes
SELECT 
    id,
    date,
    start_time,
    end_time,
    status,
    service_id,
    professional_id
FROM appointments
WHERE date >= CURRENT_DATE - INTERVAL '7 days'
LIMIT 5;

-- Verificar services com duration_minutes
SELECT 
    id,
    name,
    duration_minutes,
    price
FROM services
LIMIT 5;
