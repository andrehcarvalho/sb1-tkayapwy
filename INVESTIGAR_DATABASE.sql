-- =====================================================
-- INVESTIGAR POR QUE NÃO HÁ DADOS
-- =====================================================

-- 1. Verificar status dos appointments
SELECT 
  'Status dos appointments' as info,
  status,
  COUNT(*) as total
FROM appointments
GROUP BY status
ORDER BY total DESC;

-- 2. Verificar se professional_id está preenchido
SELECT 
  'Appointments com/sem profissional' as info,
  CASE 
    WHEN professional_id IS NULL THEN 'SEM profissional'
    ELSE 'COM profissional'
  END as tipo,
  COUNT(*) as total
FROM appointments
GROUP BY CASE WHEN professional_id IS NULL THEN 'SEM profissional' ELSE 'COM profissional' END;

-- 3. Ver appointments recentes
SELECT 
  'Appointments recentes' as info,
  id,
  date,
  status,
  professional_id,
  professional_name
FROM appointments
WHERE date >= CURRENT_DATE - INTERVAL '30 days'
ORDER BY date DESC
LIMIT 5;

-- 4. Verificar quantos profissionais existem
SELECT 
  'Total de profissionais' as info,
  COUNT(*) as total,
  COUNT(DISTINCT user_id) as usuarios
FROM staff;

-- 5. Listar profissionais
SELECT 
  'Lista de profissionais' as info,
  id,
  nome,
  tipo
FROM staff
LIMIT 5;

-- 6. Verificar se há turnos para outros dias além de sábado
SELECT 
  'Turnos por dia da semana' as info,
  weekday,
  CASE weekday
    WHEN 0 THEN 'Domingo'
    WHEN 1 THEN 'Segunda'
    WHEN 2 THEN 'Terça'
    WHEN 3 THEN 'Quarta'
    WHEN 4 THEN 'Quinta'
    WHEN 5 THEN 'Sexta'
    WHEN 6 THEN 'Sábado'
  END as dia_nome,
  COUNT(*) as total_turnos
FROM staff_shifts
GROUP BY weekday
ORDER BY weekday;

-- 7. CORRIGIR: Mudar status para 'confirmado' nos appointments do último mês
UPDATE appointments
SET status = 'confirmado'
WHERE date >= CURRENT_DATE - INTERVAL '30 days'
  AND status IS DISTINCT FROM 'confirmado'
RETURNING id, date, status;

-- 8. Verificar novamente após update
SELECT 
  'Após UPDATE' as info,
  status,
  COUNT(*) as total
FROM appointments
WHERE date >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY status;
