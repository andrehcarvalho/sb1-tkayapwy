/*
  MANUAL SQL FIX - Execute no Supabase Dashboard SQL Editor

  PROBLEMA: A view stripe_user_subscriptions tem um bug que impede
  o LEFT JOIN de funcionar corretamente quando há subscriptions com
  deleted_at IS NOT NULL.

  SOLUÇÃO: Mover a condição "s.deleted_at IS NULL" do WHERE para
  o ON clause do JOIN.

  COMO EXECUTAR:
  1. Vá ao Supabase Dashboard
  2. Navegue até SQL Editor
  3. Cole este SQL completo abaixo
  4. Clique em "Run"
*/

-- Drop the existing view
DROP VIEW IF EXISTS stripe_user_subscriptions;

-- Recreate the view with the fix
CREATE VIEW stripe_user_subscriptions WITH (security_invoker = true) AS
SELECT
    c.customer_id,
    s.subscription_id,
    s.status as subscription_status,
    s.price_id,
    s.current_period_start,
    s.current_period_end,
    s.cancel_at_period_end,
    s.payment_method_brand,
    s.payment_method_last4
FROM stripe_customers c
LEFT JOIN stripe_subscriptions s
    ON c.customer_id = s.customer_id
    AND s.deleted_at IS NULL  -- Moved from WHERE to ON clause
WHERE c.user_id = auth.uid()
AND c.deleted_at IS NULL;

-- Ensure authenticated users can read from this view
GRANT SELECT ON stripe_user_subscriptions TO authenticated;

/*
  VERIFICAÇÃO RÁPIDA:

  Após executar o SQL acima, teste com esta query:

  SELECT * FROM stripe_user_subscriptions;

  Você deve ver:
  - customer_id preenchido
  - subscription_id preenchido (se houver subscription ativa)
  - subscription_status = 'active' (se houver subscription ativa)
  - Outras colunas com os dados corretos

  Se não aparecer nada, verifique se:
  1. Você está logado com o usuário correto
  2. Existe um registro em stripe_customers com seu user_id
  3. Existe um registro em stripe_subscriptions com o customer_id correto
*/
