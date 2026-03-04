# CORREÇÃO: Erro user_id em sale_items

## Erro Encontado
```
null value in column "user_id" of relation "sale_items" violates not-null constraint
```

## Causa
A tabela `sale_items` tem uma coluna `user_id` com constraint NOT NULL, mas essa coluna é redundante. O `user_id` já existe na tabela `sales` (que é a tabela pai).

## Solução Rápida

### Opção 1: Remover a Coluna (RECOMENDADO)
Copie e cole no Supabase SQL Editor:

```sql
-- Remover a coluna user_id de sale_items (é redundante)
ALTER TABLE public.sale_items DROP COLUMN IF EXISTS user_id;
```

### Opção 2: Tornar Nullable (se precisar manter)
Se por algum motivo precisar manter a coluna:

```sql
-- Tornar user_id nullable
ALTER TABLE public.sale_items ALTER COLUMN user_id DROP NOT NULL;
```

## Por Que Isso Aconteceu?

A coluna `user_id` em `sale_items` é **redundante** porque:
1. `sale_items` tem foreign key para `sales` (via `sale_id`)
2. `sales` já tem `user_id`
3. Para buscar o user_id de um sale_item: `JOIN sales ON sales.id = sale_items.sale_id`

## Verificar Após Correção

```sql
-- Ver estrutura da tabela
\d sale_items

-- Ou via query
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'sale_items'
ORDER BY ordinal_position;
```

A coluna `user_id` não deve mais aparecer (Opção 1) ou deve estar como `nullable: YES` (Opção 2).

## Testar

Depois de aplicar a correção:
1. Volte para sua aplicação
2. Crie uma nova venda
3. Adicione produtos
4. Clique em "Salvar"
5. Deve funcionar agora! ✓
