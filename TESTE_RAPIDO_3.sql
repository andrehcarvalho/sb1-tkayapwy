-- TESTE RÁPIDO: get_payment_method_distribution
SELECT * FROM get_payment_method_distribution(
    'b972e0f4-0908-4dc2-9397-10dc48b294c3'::uuid,
    (CURRENT_DATE - INTERVAL '30 days')::date,
    CURRENT_DATE
);
