# Instruções para Aplicar Migrations Manualmente

## Problema Identificado
As vendas finalizadas estão com `total = 0` porque a função `finalize_sale` não estava calculando e armazenando os totais na tabela `sales`.

## Ordem de Aplicação

Execute estas migrations **na ordem exata** abaixo no Supabase Dashboard → SQL Editor:

### 1. Fix sale_items Schema (PRIMEIRO)
**Arquivo:** `20251014000001_fix_sale_items_schema.sql`

**O que faz:**
- Adiciona colunas faltantes: `sold_unit`, `cost_price`, `total_price`
- Adiciona constraints de validação
- Faz backfill de `total_price` para registros existentes

**Como aplicar:**
1. Abra o Supabase Dashboard
2. Vá em SQL Editor
3. Copie TODO o conteúdo do arquivo `20251014000001_fix_sale_items_schema.sql`
4. Cole no editor
5. Clique em "Run"
6. Verifique se aparece: "sale_items schema fix completed successfully"

---

### 2. Update finalize_sale Function (SEGUNDO)
**Arquivo:** `20251014000002_update_finalize_sale_calculate_totals.sql`

**O que faz:**
- Atualiza a função `finalize_sale` para calcular `subtotal` e `total`
- Armazena esses valores na tabela `sales` ao finalizar
- Mantém toda a lógica FIFO existente
- Adiciona fallback caso funções FIFO não existam

**Como aplicar:**
1. No SQL Editor do Supabase
2. Copie TODO o conteúdo do arquivo `20251014000002_update_finalize_sale_calculate_totals.sql`
3. Cole no editor
4. Clique em "Run"
5. Verifique se não há erros

---

### 3. Backfill Sales Totals (TERCEIRO)
**Arquivo:** `20251014000003_backfill_sales_totals.sql`

**O que faz:**
- Atualiza vendas antigas que têm `total = 0`
- Calcula os totais a partir dos `sale_items` existentes
- Aplica descontos corretamente

**Como aplicar:**
1. No SQL Editor do Supabase
2. Copie TODO o conteúdo do arquivo `20251014000003_backfill_sales_totals.sql`
3. Cole no editor
4. Clique em "Run"
5. Observe a mensagem: "Backfill completed: Updated X sales"

---

## Verificação

Após aplicar todas as migrations, execute esta query para verificar:

```sql
-- Verificar estrutura de sale_items
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'sale_items'
ORDER BY ordinal_position;

-- Verificar se as vendas têm totais
SELECT 
  id, 
  status, 
  subtotal, 
  discount, 
  total, 
  closed_at
FROM sales
WHERE status = 'finalized'
ORDER BY closed_at DESC
LIMIT 10;

-- Verificar se há vendas com total zerado
SELECT COUNT(*) as vendas_com_total_zero
FROM sales
WHERE status = 'finalized' AND total = 0;
```

## Teste Final

1. Crie uma nova venda de teste com 2-3 produtos
2. Aplique um desconto (ex: R$ 10)
3. Finalize a venda
4. Verifique no banco se `subtotal`, `discount` e `total` foram preenchidos:

```sql
SELECT 
  s.id,
  s.subtotal,
  s.discount,
  s.total,
  (SELECT SUM(quantity * unit_price) FROM sale_items WHERE sale_id = s.id) as calculated_subtotal
FROM sales s
WHERE s.status = 'finalized'
ORDER BY s.closed_at DESC
LIMIT 1;
```

O `total` deve ser igual a: `subtotal - discount`

## Troubleshooting

### Se a migration 1 falhar com "column already exists"
- As colunas já existem, pode pular para migration 2

### Se a migration 2 falhar com "function does not exist"
- Verifique se as funções FIFO existem (calculate_fifo_cost, etc.)
- A função tem fallback, então deve funcionar mesmo sem FIFO

### Se após aplicar ainda aparecer total = 0
- Execute a query de backfill novamente (migration 3)
- Verifique se existem sale_items para essas vendas

## Migrations FIFO Opcionais

Se você quiser habilitar o sistema FIFO completo (recomendado para produtos de revenda), aplique também:

1. `20251012_add_quantity_remaining_to_product_purchases.sql`
2. `20251012_create_purchase_batch_consumption_table.sql`
3. `20251012_create_calculate_fifo_cost_function.sql`
4. `20251012_update_add_product_purchase_function.sql`

Essas migrations já existem no diretório e podem ser aplicadas depois das 3 principais.
