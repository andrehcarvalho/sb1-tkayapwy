# Quick Start - Corrigir Total das Vendas

## Resumo do Problema
A venda que você fez está com `total = 0` porque a função `finalize_sale` não calcula e armazena os valores.

## Solução Rápida (3 passos)

### Passo 1: Copiar e Colar
Abra: `20251014000001_fix_sale_items_schema.sql`
- Copie TODO o conteúdo
- Cole no Supabase SQL Editor
- Execute

### Passo 2: Copiar e Colar
Abra: `20251014000002_update_finalize_sale_calculate_totals.sql`
- Copie TODO o conteúdo
- Cole no Supabase SQL Editor
- Execute

### Passo 3: Copiar e Colar
Abra: `20251014000003_backfill_sales_totals.sql`
- Copie TODO o conteúdo
- Cole no Supabase SQL Editor
- Execute

## Verificar se Funcionou

Execute no SQL Editor:
```sql
SELECT id, subtotal, discount, total 
FROM sales 
WHERE status = 'finalized' 
ORDER BY closed_at DESC 
LIMIT 5;
```

Se os valores de `total` não estiverem zerados, funcionou! ✅

## Próximos Passos
- Faça uma nova venda de teste
- Finalize a venda
- Verifique se o total foi calculado corretamente

## Documentação Completa
Ver arquivo: `APPLY_THESE_MIGRATIONS.md`
