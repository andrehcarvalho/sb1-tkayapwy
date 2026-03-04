# ⚠️ AÇÃO NECESSÁRIA NO BANCO DE DADOS

## Problema Identificado

A view `stripe_user_subscriptions` não inclui os campos `unit_amount` e `currency` que são necessários para exibir o valor da assinatura na página de Perfil.

## Solução Necessária

Você precisa executar o seguinte SQL **MANUALMENTE** no seu banco de dados Supabase:

```sql
-- Drop the existing view
DROP VIEW IF EXISTS stripe_user_subscriptions;

-- Recreate the view with unit_amount and currency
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
    s.payment_method_last4,
    s.unit_amount,
    s.currency
FROM stripe_customers c
LEFT JOIN stripe_subscriptions s ON c.customer_id = s.customer_id
WHERE c.user_id = auth.uid()
AND c.deleted_at IS NULL
AND s.deleted_at IS NULL;

-- Grant permissions
GRANT SELECT ON stripe_user_subscriptions TO authenticated;
```

## O que foi alterado?

Adicionados os campos:
- `s.unit_amount` - Valor da assinatura em centavos (ex: 9700 = R$ 97,00)
- `s.currency` - Moeda da assinatura (ex: 'brl', 'usd')

## Verificar também

Certifique-se de que a tabela `stripe_subscriptions` tem as colunas `unit_amount` e `currency`. Se não tiver, você precisa adicionar:

```sql
-- Adicionar colunas se não existirem
ALTER TABLE stripe_subscriptions
ADD COLUMN IF NOT EXISTS unit_amount bigint,
ADD COLUMN IF NOT EXISTS currency text;
```

## Após executar o SQL

Depois de executar essas queries manualmente no Supabase, a página de Perfil mostrará:
- ✅ Valor mensal da assinatura
- ✅ Método de pagamento (bandeira e últimos 4 dígitos do cartão)
- ✅ Data da última cobrança
- ✅ Data da próxima cobrança
- ✅ Aviso se a assinatura será cancelada no fim do período

## Status Atual

✅ Interface atualizada e pronta
⚠️ Aguardando você executar o SQL acima manualmente
