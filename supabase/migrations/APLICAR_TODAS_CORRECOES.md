# APLICAR TODAS AS CORREÇÕES - GUIA RÁPIDO

## Situação Atual

Você tem 2 erros que precisam ser corrigidos:

1. ❌ Erro de constraint em `payment_status`
2. ❌ Erro de constraint em `user_id` de `sale_items`

---

## SOLUÇÃO: Execute Este Script Completo

Copie **TUDO** abaixo e cole no **Supabase SQL Editor** (uma vez só):

```sql
-- ============================================================
-- CORREÇÃO 1: Fix payment_status constraint
-- ============================================================

-- Drop constraint antiga
ALTER TABLE public.sales DROP CONSTRAINT IF EXISTS sales_payment_status_check;

-- Limpar dados existentes
UPDATE public.sales
SET payment_status = 'Pendente'
WHERE payment_status IS NULL OR payment_status NOT IN ('Pendente', 'Pago');

-- Adicionar constraint correta
ALTER TABLE public.sales 
ADD CONSTRAINT sales_payment_status_check 
CHECK (payment_status IS NULL OR payment_status IN ('Pendente', 'Pago'));

-- Set default
ALTER TABLE public.sales 
ALTER COLUMN payment_status SET DEFAULT 'Pendente';

-- ============================================================
-- CORREÇÃO 2: Fix user_id in sale_items
-- ============================================================

-- Remover coluna user_id de sale_items (é redundante)
ALTER TABLE public.sale_items DROP COLUMN IF EXISTS user_id;

-- ============================================================
-- VERIFICAÇÃO
-- ============================================================

-- Verificar payment_status constraint
SELECT conname, pg_get_constraintdef(oid) 
FROM pg_constraint 
WHERE conname = 'sales_payment_status_check';

-- Verificar colunas de sale_items
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'sale_items'
ORDER BY ordinal_position;

-- Sucesso!
DO $$
BEGIN
  RAISE NOTICE '✓ Todas as correções aplicadas com sucesso!';
END $$;
```

---

## Depois de Executar

1. **Criar Nova Venda**
   - Acesse a página de vendas
   - Adicione produtos
   - Selecione método de pagamento
   - Clique em "Salvar" → Deve funcionar ✓
   - Clique em "Finalizar" → Deve funcionar ✓

2. **Verificar no Caixa**
   - Acesse Contas a Receber
   - A venda deve aparecer com:
     - Total correto (não zero)
     - Método de pagamento correto
     - Status correto (Pendente ou Pago)

---

## O Que Foi Corrigido?

### 1. Constraint de payment_status
- **Antes**: Constraint com valores errados
- **Depois**: Aceita apenas 'Pendente' e 'Pago'
- **Resultado**: Criar vendas funciona

### 2. Coluna user_id em sale_items
- **Antes**: Coluna obrigatória (NOT NULL) e redundante
- **Depois**: Coluna removida (user_id já existe em sales)
- **Resultado**: Salvar itens funciona

---

## Migrations Criadas (Opcional)

Se preferir aplicar via migrations:
- `20251014000005_fix_payment_status_constraint.sql`
- `20251014000006_fix_sale_items_user_id.sql`

Mas o script acima faz tudo de uma vez!

---

## Problemas?

Se ainda der erro:
1. Verifique se executou o script completo
2. Confira os resultados da seção VERIFICAÇÃO
3. Teste criar uma venda do zero
4. Me avise qual erro apareceu

---

✅ **Execute o script e teste!**
