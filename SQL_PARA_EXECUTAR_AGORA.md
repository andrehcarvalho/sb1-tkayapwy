# 🚨 SQL PARA EXECUTAR NO SUPABASE AGORA

## Copie e execute este SQL no Supabase SQL Editor:

```sql
CREATE OR REPLACE VIEW insights_service_profitability_hourly AS
WITH base_service_data AS (
  SELECT 
    ism.*,
    s.duration_minutes
  FROM insights_service_profit_monthly ism
  LEFT JOIN services s ON s.id = ism.service_id
),
time_calculations AS (
  SELECT 
    *,
    COALESCE(duration_minutes, 0) * appointments_count as total_minutes,
    COALESCE(duration_minutes, 0) as avg_minutes_per_appointment,
    COALESCE(duration_minutes, 0) * appointments_count / 60.0 as total_hours
  FROM base_service_data
)
SELECT 
  user_id,
  month,
  service_id,
  service_name,
  revenue_total,
  discount_total,
  commission_total,
  product_cost_total,
  fixed_cost_allocated,
  profit_total,
  appointments_count,
  profit_per_appointment,
  duration_minutes as service_duration_minutes,
  total_minutes,
  total_hours,
  avg_minutes_per_appointment,
  CASE 
    WHEN total_hours > 0 THEN profit_total / total_hours
    ELSE 0
  END as profit_per_hour,
  CASE 
    WHEN total_hours > 0 THEN
      ROUND((profit_total / total_hours) / NULLIF(profit_total, 0) * 100, 2)
    ELSE 0
  END as efficiency_ratio
FROM time_calculations
WHERE duration_minutes IS NOT NULL AND duration_minutes > 0
ORDER BY month DESC, profit_per_hour DESC;
```

## Após executar, teste com:

```sql
SELECT * FROM insights_service_profitability_hourly LIMIT 10;
```

## Se der erro de permissão, execute também:

```sql
GRANT SELECT ON insights_service_profitability_hourly TO authenticated;
GRANT SELECT ON insights_service_profitability_hourly TO service_role;
```

---

✅ Pronto! Depois de executar, acesse: `/app/relatorios/rentabilidade-horaria`

