-- ================================================================
-- SCRIPT PARA DELETAR USUÁRIOS DE TESTE DO SISTEMA KLLINO
-- ================================================================
-- Este script remove completamente todos os dados associados aos
-- usuários de teste do banco de dados, incluindo todas as tabelas
-- relacionadas.
--
-- USUÁRIOS A SEREM DELETADOS:
-- - a46e1076-f174-4139-bd14-c43d2440624c
-- - 6d591222-be7a-428a-84eb-3ce8700f984c
--
-- ATENÇÃO: Esta operação é IRREVERSÍVEL!
-- ================================================================

BEGIN;

-- IDs dos usuários que serão deletados
DO $$
DECLARE
  user_id_1 uuid := 'a46e1076-f174-4139-bd14-c43d2440624c';
  user_id_2 uuid := '6d591222-be7a-428a-84eb-3ce8700f984c';
BEGIN
  RAISE NOTICE '🗑️  Iniciando processo de deleção dos usuários de teste...';
  RAISE NOTICE '   User ID 1: %', user_id_1;
  RAISE NOTICE '   User ID 2: %', user_id_2;
  RAISE NOTICE '';

  -- ==============================================================
  -- 1. DELETAR SMART ACTIONS (Ações Inteligentes)
  -- ==============================================================
  RAISE NOTICE '📋 Deletando smart actions...';

  DELETE FROM smart_actions_history
  WHERE user_id IN (user_id_1, user_id_2);

  DELETE FROM smart_actions_templates
  WHERE user_id IN (user_id_1, user_id_2);

  DELETE FROM service_followup_rules
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 2. DELETAR MARKETING ASSETS
  -- ==============================================================
  RAISE NOTICE '🎨 Deletando marketing assets...';

  DELETE FROM marketing_assets
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 3. DELETAR BIRTHDAY MESSAGES
  -- ==============================================================
  RAISE NOTICE '🎂 Deletando mensagens de aniversário...';

  DELETE FROM birthday_messages
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 4. DELETAR REMINDER NOTIFICATIONS
  -- ==============================================================
  RAISE NOTICE '🔔 Deletando notificações de lembretes...';

  DELETE FROM reminder_notifications
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 5. DELETAR BUSINESS GOALS
  -- ==============================================================
  RAISE NOTICE '🎯 Deletando metas de negócio...';

  DELETE FROM business_goals
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 6. DELETAR ONBOARDING PROGRESS
  -- ==============================================================
  RAISE NOTICE '📝 Deletando progresso de onboarding...';

  DELETE FROM onboarding_progress
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 7. DELETAR PURCHASE BATCH CONSUMPTION
  -- ==============================================================
  RAISE NOTICE '📦 Deletando registros de consumo de lotes...';

  DELETE FROM purchase_batch_consumption
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 8. DELETAR STRIPE (Assinaturas e Pedidos)
  -- ==============================================================
  RAISE NOTICE '💳 Deletando dados do Stripe...';

  DELETE FROM stripe_subscriptions
  WHERE customer_id IN (
    SELECT customer_id FROM stripe_customers
    WHERE user_id IN (user_id_1, user_id_2)
  );

  DELETE FROM stripe_orders
  WHERE customer_id IN (
    SELECT customer_id FROM stripe_customers
    WHERE user_id IN (user_id_1, user_id_2)
  );

  DELETE FROM stripe_customers
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 9. DELETAR STAFF PORTAL ACCESS
  -- ==============================================================
  RAISE NOTICE '🔐 Deletando acessos ao portal de staff...';

  DELETE FROM staff_portal_access
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 10. DELETAR COMMISSION PERIODS E ITEMS
  -- ==============================================================
  RAISE NOTICE '💰 Deletando períodos de comissão...';

  DELETE FROM commission_period_items
  WHERE period_id IN (
    SELECT id FROM commission_periods
    WHERE user_id IN (user_id_1, user_id_2)
  );

  DELETE FROM commission_periods
  WHERE user_id IN (user_id_1, user_id_2);

  DELETE FROM commission_advances
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 11. DELETAR STAFF TIME OFF E SHIFTS
  -- ==============================================================
  RAISE NOTICE '⏰ Deletando folgas e turnos de staff...';

  DELETE FROM staff_time_off
  WHERE user_id IN (user_id_1, user_id_2);

  DELETE FROM staff_shifts
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 12. DELETAR SALON HOURS E EXCEPTIONS
  -- ==============================================================
  RAISE NOTICE '🏪 Deletando horários e exceções do salão...';

  DELETE FROM salon_exceptions
  WHERE user_id IN (user_id_1, user_id_2);

  DELETE FROM salon_hours
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 13. DELETAR SALES E SALE ITEMS
  -- ==============================================================
  RAISE NOTICE '🛒 Deletando vendas...';

  DELETE FROM sale_items
  WHERE sale_id IN (
    SELECT id FROM sales
    WHERE user_id IN (user_id_1, user_id_2)
  );

  DELETE FROM sales
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 14. DELETAR APPOINTMENT SERVICES
  -- ==============================================================
  RAISE NOTICE '📅 Deletando serviços de agendamentos...';

  DELETE FROM appointment_services
  WHERE appointment_id IN (
    SELECT id FROM appointments
    WHERE user_id IN (user_id_1, user_id_2)
  );

  -- ==============================================================
  -- 15. DELETAR SERVICE CATEGORIES
  -- ==============================================================
  RAISE NOTICE '📂 Deletando categorias de serviços...';

  DELETE FROM service_categories
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 16. DELETAR PRODUCT PURCHASES
  -- ==============================================================
  RAISE NOTICE '📦 Deletando compras de produtos...';

  DELETE FROM product_purchases
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 17. DELETAR EMAIL LOGS
  -- ==============================================================
  RAISE NOTICE '📧 Deletando logs de email...';

  DELETE FROM email_logs
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 18. DELETAR FIXED COSTS (CUSTOS FIXOS)
  -- ==============================================================
  RAISE NOTICE '💸 Deletando custos fixos...';

  DELETE FROM deleted_fixed_costs
  WHERE user_id IN (user_id_1, user_id_2);

  DELETE FROM monthly_fixed_costs
  WHERE user_id IN (user_id_1, user_id_2);

  DELETE FROM fixed_cost_types
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 19. DELETAR CLIENTS
  -- ==============================================================
  RAISE NOTICE '👥 Deletando clientes...';

  DELETE FROM clients
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 20. DELETAR STOCK MOVEMENTS
  -- ==============================================================
  RAISE NOTICE '📊 Deletando movimentações de estoque...';

  DELETE FROM stock_movements
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 21. DELETAR SERVICE PRODUCTS
  -- ==============================================================
  RAISE NOTICE '🔗 Deletando relacionamentos serviço-produto...';

  DELETE FROM service_products
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 22. DELETAR SERVICES
  -- ==============================================================
  RAISE NOTICE '✂️ Deletando serviços...';

  DELETE FROM services
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 23. DELETAR PRODUCTS
  -- ==============================================================
  RAISE NOTICE '🧴 Deletando produtos...';

  DELETE FROM products
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 24. DELETAR APPOINTMENTS
  -- ==============================================================
  RAISE NOTICE '📆 Deletando agendamentos...';

  DELETE FROM appointments
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 25. DELETAR STAFF
  -- ==============================================================
  RAISE NOTICE '👔 Deletando membros da equipe...';

  DELETE FROM staff
  WHERE user_id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 26. DELETAR PROFILES
  -- ==============================================================
  RAISE NOTICE '👤 Deletando perfis...';

  DELETE FROM profiles
  WHERE id IN (user_id_1, user_id_2);

  -- ==============================================================
  -- 27. DELETAR AUTH.USERS (TABELA DE AUTENTICAÇÃO)
  -- ==============================================================
  RAISE NOTICE '🔑 Deletando usuários da tabela auth.users...';

  DELETE FROM auth.users
  WHERE id IN (user_id_1, user_id_2);

  RAISE NOTICE '';
  RAISE NOTICE '✅ Processo de deleção concluído com sucesso!';
  RAISE NOTICE '   Todos os dados dos usuários foram removidos.';
END $$;

-- Confirmar as mudanças
COMMIT;

-- ================================================================
-- FIM DO SCRIPT
-- ================================================================
