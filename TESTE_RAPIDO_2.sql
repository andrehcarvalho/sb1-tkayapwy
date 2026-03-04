-- TESTE RÁPIDO: get_daily_revenue
SELECT * FROM get_daily_revenue(
    'b972e0f4-0908-4dc2-9397-10dc48b294c3'::uuid,
    (CURRENT_DATE - INTERVAL '30 days')::date,
    CURRENT_DATE
) LIMIT 5;
