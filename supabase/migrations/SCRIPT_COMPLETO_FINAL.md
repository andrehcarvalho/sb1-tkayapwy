# SCRIPT COMPLETO DE TODAS AS CORREÇÕES

## Erros que Este Script Resolve

1. ✓ Constraint errado em `payment_status`
2. ✓ Coluna `user_id` redundante em `sale_items`
3. ✓ Função `finalize_sale` com SECURITY DEFINER (RLS issue)

---

## EXECUTE ESTE SCRIPT COMPLETO

Copie **TUDO** e cole no **Supabase SQL Editor**:

```sql
-- ================================================================
-- CORREÇÃO 1: Fix payment_status constraint
-- ================================================================

ALTER TABLE public.sales DROP CONSTRAINT IF EXISTS sales_payment_status_check;

UPDATE public.sales
SET payment_status = 'Pendente'
WHERE payment_status IS NULL OR payment_status NOT IN ('Pendente', 'Pago');

ALTER TABLE public.sales 
ADD CONSTRAINT sales_payment_status_check 
CHECK (payment_status IS NULL OR payment_status IN ('Pendente', 'Pago'));

ALTER TABLE public.sales 
ALTER COLUMN payment_status SET DEFAULT 'Pendente';

-- ================================================================
-- CORREÇÃO 2: Remove user_id from sale_items
-- ================================================================

ALTER TABLE public.sale_items DROP COLUMN IF EXISTS user_id;

-- ================================================================
-- CORREÇÃO 3: Fix finalize_sale RLS issue
-- ================================================================

CREATE OR REPLACE FUNCTION public.finalize_sale(
  p_user_id uuid,
  p_sale_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER  -- MUDANÇA PRINCIPAL: de DEFINER para INVOKER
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
  IF NOT EXISTS (SELECT 1 FROM public.sale_items WHERE sale_id = p_sale_id) THEN
    RAISE EXCEPTION 'sale_has_no_items';
  END IF;

  SELECT * INTO v_sale_record
  FROM public.sales
  WHERE id = p_sale_id AND user_id = p_user_id AND status = 'open'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sale not found or not in open status';
  END IF;

  SELECT COALESCE(SUM(quantity * unit_price), 0)
  INTO v_subtotal
  FROM public.sale_items
  WHERE sale_id = p_sale_id;

  v_discount := COALESCE(v_sale_record.discount, 0);
  v_total := GREATEST(0, v_subtotal - v_discount);

  FOR v_item_record IN
    SELECT si.id, si.product_id, si.quantity, si.sold_unit
    FROM public.sale_items si
    WHERE si.sale_id = p_sale_id
  LOOP
    v_sale_item_id := v_item_record.id;

    SELECT * INTO v_product_record
    FROM public.products
    WHERE id = v_item_record.product_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product not found: %', v_item_record.product_id;
    END IF;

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

    IF v_product_record.product_type = 'resale' THEN
      BEGIN
        v_fifo_result := public.calculate_fifo_cost(
          v_product_record.id,
          v_base_quantity
        );

        IF v_fifo_result IS NOT NULL AND (v_fifo_result->>'ok')::boolean THEN
          v_fifo_cost_per_unit := (v_fifo_result->>'cost_per_base_unit')::numeric;

          UPDATE public.sale_items
          SET cost_price = v_fifo_cost_per_unit
          WHERE id = v_sale_item_id;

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

GRANT EXECUTE ON FUNCTION public.finalize_sale(uuid, uuid) TO authenticated;

-- ================================================================
-- SUCESSO!
-- ================================================================

DO $$
BEGIN
  RAISE NOTICE '✓✓✓ Todas as correções aplicadas com sucesso! ✓✓✓';
END $$;
```

---

## Teste Completo Após Executar

1. **Criar Nova Venda**
   - Acesse a página de vendas
   - Adicione produtos → Deve funcionar ✓

2. **Preencher Informações**
   - Selecione método de pagamento (obrigatório)
   - Escolha status (Pendente/Pago)
   - Digite nome e telefone do cliente (opcional)

3. **Salvar**
   - Clique em "Salvar" → Deve funcionar ✓

4. **Finalizar**
   - Clique em "Finalizar" → Deve funcionar ✓

5. **Verificar no Caixa**
   - Acesse Contas a Receber
   - A venda deve aparecer com:
     - Total correto (não zero)
     - Método de pagamento correto
     - Status correto

---

## O Que Foi Corrigido?

### 1. Payment Status Constraint
- **Problema**: Constraint com valores errados
- **Solução**: Aceita apenas 'Pendente' e 'Pago'
- **Resultado**: Criar vendas funciona

### 2. User ID em sale_items
- **Problema**: Coluna redundante com NOT NULL
- **Solução**: Removida (user_id já existe em sales)
- **Resultado**: Salvar itens funciona

### 3. Function finalize_sale RLS
- **Problema**: SECURITY DEFINER bloqueava RLS
- **Solução**: Mudado para SECURITY INVOKER
- **Resultado**: Finalizar vendas funciona

---

## Arquivos Criados

**Documentação:**
- `SCRIPT_COMPLETO_FINAL.md` (este arquivo)
- `FIX_CONSTRAINT_ERROR.md`
- `FIX_SALE_ITEMS_USER_ID.md`
- `FIX_FINALIZE_SALE_RLS.md`

**Migrations Individuais (opcional):**
- `20251014000005_fix_payment_status_constraint.sql`
- `20251014000006_fix_sale_items_user_id.sql`
- `20251014000007_fix_finalize_sale_rls.sql`

---

✅ **Execute o script e teste criar uma venda completa!**
