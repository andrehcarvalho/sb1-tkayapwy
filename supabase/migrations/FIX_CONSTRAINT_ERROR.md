# CORREÇÃO: Erro de Constraint no payment_status

## Erro Encontrado
```
new row for relation "sales" violates check constraint "sales_payment_status_check"
```

## Causa
A migration anterior criou uma constraint com valores que não batem com o código.

## Solução Rápida (2 Passos)

### Passo 1: Executar Query de Correção
Copie e cole no Supabase SQL Editor:

```sql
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
```

### Passo 2: Testar Novamente
1. Acesse a página de criar nova venda
2. Adicione produtos
3. Selecione método de pagamento
4. Finalize a venda
5. Deve funcionar agora!

## Verificar se Funcionou

Execute no SQL Editor:
```sql
-- Ver constraint atual
SELECT conname, pg_get_constraintdef(oid) 
FROM pg_constraint 
WHERE conname = 'sales_payment_status_check';

-- Ver valores atuais
SELECT DISTINCT payment_status 
FROM sales 
WHERE payment_status IS NOT NULL;
```

Deve retornar apenas: `Pendente` e `Pago`

## Alternativa: Usar Migration Completa

Se preferir, execute a migration completa:
**`20251014000005_fix_payment_status_constraint.sql`**

Esta migration faz tudo automaticamente.
