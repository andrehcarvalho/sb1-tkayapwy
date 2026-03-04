-- Ver estrutura da tabela appointments
SELECT 
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'appointments'
  AND table_schema = 'public'
ORDER BY ordinal_position;

-- Ver alguns dados de exemplo
SELECT 
  id,
  date,
  start_time,
  end_time,
  status,
  total_price,
  professional_id,
  user_id
FROM appointments
LIMIT 3;
