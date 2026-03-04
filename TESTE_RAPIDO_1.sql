-- TESTE RÁPIDO: get_dashboard_kpis
SELECT * FROM get_dashboard_kpis(
    'b972e0f4-0908-4dc2-9397-10dc48b294c3'::uuid,
    (CURRENT_DATE - INTERVAL '30 days')::date,
    CURRENT_DATE
);
