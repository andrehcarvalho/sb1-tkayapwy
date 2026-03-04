# Instruções para Correção do Erro FIFO

## Problema Identificado

O erro ocorria porque a função `finalize_sale` estava chamando `calculate_fifo_cost` com apenas 2 parâmetros, mas a função espera 3 parâmetros:

**Chamada incorreta:**
```sql
calculate_fifo_cost(product_id, quantity)
```

**Chamada correta:**
```sql
calculate_fifo_cost(user_id, product_id, quantity)
```

Além disso, havia uma inconsistência de nomes de tabela:
- A função `calculate_fifo_cost` usa `product_purchases`
- A função `finalize_sale` antiga estava usando `purchases`

## Solução

### Opção 1: Aplicar via Supabase Dashboard

1. Acesse o **Supabase Dashboard**
2. Vá em **SQL Editor**
3. Cole o conteúdo completo do arquivo: `supabase/migrations/20251014000008_fix_calculate_fifo_cost_parameters.sql`
4. Execute o script
5. Verifique se não há erros na execução

### Opção 2: Aplicar via CLI do Supabase

Se você estiver usando o Supabase CLI localmente:

```bash
npx supabase migration up
```

Isso aplicará automaticamente a nova migração.

## Mudanças Principais

A nova migração corrige:

1. **Parâmetros corretos**: A chamada para `calculate_fifo_cost` agora inclui os 3 parâmetros obrigatórios:
   - `p_user_id` (UUID do usuário)
   - `v_product_record.id` (UUID do produto)
   - `v_base_quantity` (quantidade em unidades base)

2. **Nome correto da tabela**: Todas as referências agora usam `product_purchases` (não `purchases`)

3. **Coluna correta**: Usa `quantity_remaining_base` da tabela `product_purchases`

## Verificação

Após aplicar a migração, teste novamente:

1. Crie uma venda com produtos de revenda
2. Adicione itens à venda
3. Tente finalizar a venda
4. O erro "function public.calculate_fifo_cost(uuid, numeric) does not exist" não deve mais aparecer

## Código da Correção

O arquivo de migração está em:
```
supabase/migrations/20251014000008_fix_calculate_fifo_cost_parameters.sql
```

Se preferir, você pode copiar e colar o conteúdo diretamente no SQL Editor do Supabase Dashboard.

## Suporte

Se ainda houver problemas após aplicar esta correção, verifique:

1. Se a tabela `product_purchases` existe e tem a coluna `quantity_remaining_base`
2. Se a função `calculate_fifo_cost` está criada com 3 parâmetros (user_id, product_id, quantity)
3. Os logs de erro no Supabase para mais detalhes
