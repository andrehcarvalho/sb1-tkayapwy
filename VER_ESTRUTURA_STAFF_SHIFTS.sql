-- Ver estrutura de salon_hours
SELECT 
  'salon_hours: estrutura' as info,
  column_name,
  data_type
FROM information_schema.columns
WHERE table_name = 'salon_hours'
ORDER BY ordinal_position;

-- Ver dados de salon_hours
SELECT * FROM salon_hours LIMIT 10;

-- Ver staff ativos
SELECT 
  'staff ativos' as info,
  COUNT(*) as total,
  string_agg(nome, ', ') as nomes
FROM staff
WHERE ativo = true;
