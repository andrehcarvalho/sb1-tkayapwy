# CORREÇÃO: Erro ao Finalizar Venda

## Erro
```
Não é possível finalizar uma venda sem itens. Adicione produtos primeiro.
```

## Causa
A função `finalize_sale` usa `SECURITY DEFINER`, o que significa que ela executa com os privilégios do dono da função, não do usuário. Por isso, o RLS (Row Level Security) bloqueia o acesso aos `sale_items`, mesmo que eles existam.

## Solução
Mudar a função para `SECURITY INVOKER`, fazendo ela executar com os privilégios do usuário chamador.

## Script de Correção

Copie e cole no **Supabase SQL Editor**:

```sql
-- Recriar finalize_sale com SECURITY INVOKER
CREATE OR REPLACE FUNCTION public.finalize_sale(
  p_user_id uuid,
  p_sale_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER  -- Mudança principal: de DEFINER para INVOKER
SET search_path = public
AS $$
DECLARE
  v_sale_record RECORD;
  v_item_record RECORD;
  v_product_record RECORD;
  v_base_quantity numeric;
  v_remaining_to_deduct numeric;
  v_batch_record RECORD;
  v_deduct_from_batch numeric;
  v_sale_item_id uuid;
  v_fifo_result jsonb;
  v_fifo_cost_per_unit numeric;
  v_subtotal numeric := 0;
  v_discount numeric := 0;
  v_total numeric := 0;
BEGIN
  -- Validate that sale has items
  IF NOT EXISTS (SELECT 1 FROM public.sale_items WHERE sale_id = p_sale_id) THEN
    RAISE EXCEPTION 'sale_has_no_items';
  END IF;

  -- Lock and validate sale
  SELECT * INTO v_sale_record
  FROM public.sales
  WHERE id = p_sale_id AND user_id = p_user_id AND status = 'open'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sale not found or not in open status';
  END IF;

  -- Calculate subtotal from sale_items
  SELECT COALESCE(SUM(quantity * unit_price), 0)
  INTO v_subtotal
  FROM public.sale_items
  WHERE sale_id = p_sale_id;

  -- Get discount from sale
  v_discount := COALESCE(v_sale_record.discount, 0);

  -- Calculate total
  v_total := GREATEST(0, v_subtotal - v_discount);

  -- Process each sale item for stock deduction
  FOR v_item_record IN
    SELECT si.id, si.product_id, si.quantity, si.sold_unit
    FROM public.sale_items si
    WHERE si.sale_id = p_sale_id
  LOOP
    v_sale_item_id := v_item_record.id;

    -- Get product details
    SELECT * INTO v_product_record
    FROM public.products
    WHERE id = v_item_record.product_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product not found: %', v_item_record.product_id;
    END IF;

    -- Convert sold quantity to base units
    CASE v_item_record.sold_unit
      WHEN 'kg' THEN
        v_base_quantity := v_item_record.quantity * 1000;
      WHEN 'l' THEN
        v_base_quantity := v_item_record.quantity * 1000;
      WHEN 'display_unit' THEN
        IF v_product_record.unit_size_in_base IS NULL OR v_product_record.unit_size_in_base <= 0 THEN
          RAISE EXCEPTION 'Invalid unit_size_in_base for product %', v_product_record.name;
        END IF;
        v_base_quantity := v_item_record.quantity * v_product_record.unit_size_in_base;
      ELSE
        v_base_quantity := v_item_record.quantity;
    END CASE;

    -- Only process FIFO for resale products
    IF v_product_record.product_type = 'resale' THEN
      -- Call calculate_fifo_cost to get cost and validate stock
      BEGIN
        v_fifo_result := public.calculate_fifo_cost(
          v_product_record.id,
          v_base_quantity
        );

        IF v_fifo_result IS NOT NULL AND (v_fifo_result->>'ok')::boolean THEN
          -- Extract cost per unit
          v_fifo_cost_per_unit := (v_fifo_result->>'cost_per_base_unit')::numeric;

          -- Update sale_item with calculated cost
          UPDATE public.sale_items
          SET cost_price = v_fifo_cost_per_unit
          WHERE id = v_sale_item_id;

          -- Deduct from purchase batches in FIFO order
          v_remaining_to_deduct := v_base_quantity;

          FOR v_batch_record IN
            SELECT id, remaining_quantity_base
            FROM public.purchases
            WHERE product_id = v_product_record.id
              AND remaining_quantity_base > 0
            ORDER BY purchase_date ASC, created_at ASC
            FOR UPDATE
          LOOP
            IF v_remaining_to_deduct <= 0 THEN
              EXIT;
            END IF;

            v_deduct_from_batch := LEAST(v_batch_record.remaining_quantity_base, v_remaining_to_deduct);

            UPDATE public.purchases
            SET remaining_quantity_base = remaining_quantity_base - v_deduct_from_batch
            WHERE id = v_batch_record.id;

            v_remaining_to_deduct := v_remaining_to_deduct - v_deduct_from_batch;
          END LOOP;

          IF v_remaining_to_deduct > 0 THEN
            RAISE EXCEPTION 'Insufficient purchase inventory for product: %. Needed: %, Available: %',
              v_product_record.name, v_base_quantity, (v_base_quantity - v_remaining_to_deduct);
          END IF;

        ELSE
          RAISE EXCEPTION 'FIFO cost calculation failed for product: %', v_product_record.name;
        END IF;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE EXCEPTION 'Error processing FIFO for product %: %', v_product_record.name, SQLERRM;
      END;
    END IF;

    -- Deduct from product stock
    UPDATE public.products
    SET stock_quantity_base = stock_quantity_base - v_base_quantity
    WHERE id = v_product_record.id;

    IF v_product_record.stock_quantity_base - v_base_quantity < 0 THEN
      RAISE EXCEPTION 'Insufficient stock for product: %. Required: % %s, Available: % %s',
        v_product_record.name,
        v_base_quantity,
        v_product_record.base_unit,
        v_product_record.stock_quantity_base,
        v_product_record.base_unit;
    END IF;
  END LOOP;

  -- Update sale status and store calculated totals
  UPDATE public.sales
  SET 
    status = 'finalized',
    closed_at = now(),
    subtotal = v_subtotal,
    total = v_total
  WHERE id = p_sale_id;

  RETURN jsonb_build_object('ok', true);
EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('ok', false, 'error', SQLERRM);
END;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.finalize_sale(uuid, uuid) TO authenticated;
```

## Testar Após Aplicar

1. Criar nova venda
2. Adicionar produtos
3. Preencher método de pagamento
4. Salvar
5. **Finalizar** → Deve funcionar agora! ✓

## O Que Mudou?

**Antes:**
- `SECURITY DEFINER` → Função executava como dono
- RLS bloqueava acesso a sale_items

**Depois:**
- `SECURITY INVOKER` → Função executa como usuário
- RLS permite acesso correto a sale_items

## Verificar

```sql
-- Ver definição da função
\df+ finalize_sale

-- Ou via query
SELECT prosecdef 
FROM pg_proc 
WHERE proname = 'finalize_sale';

-- Deve retornar 'f' (false = INVOKER)
```
