/*
  # Update finalize_sale RPC function with FIFO inventory management

  1. Purpose
    - Replaces existing finalize_sale function with FIFO-aware version
    - Handles resale products differently from internal products
    - Tracks actual inventory costs using FIFO method
    - Deducts stock from purchase batches in chronological order

  2. Key Changes
    - Differentiates between 'resale' and 'internal' product types
    - For resale products:
      * Calculates FIFO cost using calculate_fifo_cost function
      * Deducts from product_purchases.quantity_remaining_base in FIFO order
      * Stores cost_price in sale_items for profit tracking
      * Logs consumption in purchase_batch_consumption table
    - For internal products:
      * Maintains existing behavior (deduct from products.stock_quantity_base)
      * Does not track purchase costs

  3. Validation
    - Ensures sale has items before processing
    - Validates sufficient purchase inventory for resale products
    - Validates sufficient stock for internal products
    - Provides clear error messages for each failure case

  4. Transaction Safety
    - All operations within implicit transaction
    - Rolls back automatically on any error
    - Maintains data consistency

  5. Stock Movement Logging
    - Creates stock_movements records for audit trail
    - Logs purchase_batch_consumption for FIFO tracking
    - Records all inventory changes
*/

CREATE OR REPLACE FUNCTION public.finalize_sale(
  p_user_id uuid,
  p_sale_id uuid
) RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_sale_record public.sales%ROWTYPE;
  v_item_record RECORD;
  v_product_record RECORD;
  v_base_quantity numeric;
  v_conversion_factor numeric;
  v_fifo_result json;
  v_fifo_cost_per_unit numeric;
  v_batch RECORD;
  v_remaining_to_deduct numeric;
  v_quantity_from_batch numeric;
  v_sale_item_id uuid;
BEGIN
  -- Validate that sale has items
  IF NOT EXISTS (SELECT 1 FROM public.sale_items WHERE sale_id = p_sale_id) THEN
    RAISE EXCEPTION 'sale_has_no_items';
  END IF;

  -- Lock and validate sale
  SELECT * INTO v_sale_record
  FROM public.sales
  WHERE id = p_sale_id
    AND user_id = p_user_id
    AND status = 'open'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sale not found or not in open status';
  END IF;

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
      AND user_id = p_user_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product not found: %', v_item_record.product_id;
    END IF;

    -- Convert sold quantity to base unit
    CASE v_item_record.sold_unit
      WHEN 'display_unit' THEN
        IF v_product_record.unit_size_in_base IS NULL OR v_product_record.unit_size_in_base <= 0 THEN
          RAISE EXCEPTION 'Product % has invalid display unit configuration', v_product_record.name;
        END IF;
        v_base_quantity := v_item_record.quantity * v_product_record.unit_size_in_base;

      WHEN 'kg' THEN
        IF v_product_record.base_unit != 'g' THEN
          RAISE EXCEPTION 'Cannot convert kg to % for product %', v_product_record.base_unit, v_product_record.name;
        END IF;
        v_base_quantity := v_item_record.quantity * 1000;

      WHEN 'l' THEN
        IF v_product_record.base_unit != 'ml' THEN
          RAISE EXCEPTION 'Cannot convert l to % for product %', v_product_record.base_unit, v_product_record.name;
        END IF;
        v_base_quantity := v_item_record.quantity * 1000;

      ELSE
        -- Direct base unit (g, ml, un)
        IF v_item_record.sold_unit != v_product_record.base_unit THEN
          RAISE EXCEPTION 'Sold unit % does not match product base unit % for product %',
            v_item_record.sold_unit, v_product_record.base_unit, v_product_record.name;
        END IF;
        v_base_quantity := v_item_record.quantity;
    END CASE;

    -- Handle based on product type
    IF v_product_record.product_type = 'resale' THEN
      -- ========================================
      -- RESALE PRODUCT: Use FIFO inventory
      -- ========================================

      -- Calculate FIFO cost
      SELECT public.calculate_fifo_cost(p_user_id, v_item_record.product_id, v_base_quantity)
      INTO v_fifo_result;

      -- Check if FIFO calculation was successful
      IF NOT (v_fifo_result->>'ok')::boolean THEN
        RAISE EXCEPTION 'FIFO cost calculation failed for product %: %',
          v_product_record.name, v_fifo_result->>'error';
      END IF;

      -- Extract cost per unit
      v_fifo_cost_per_unit := (v_fifo_result->>'cost_per_base_unit')::numeric;

      -- Update sale_item with calculated cost
      UPDATE public.sale_items
      SET cost_price = v_fifo_cost_per_unit
      WHERE id = v_sale_item_id;

      -- Deduct from purchase batches in FIFO order
      v_remaining_to_deduct := v_base_quantity;

      FOR v_batch IN
        SELECT
          id,
          quantity_remaining_base,
          unit_cost
        FROM public.product_purchases
        WHERE user_id = p_user_id
          AND product_id = v_item_record.product_id
          AND quantity_remaining_base > 0
        ORDER BY purchase_date ASC, created_at ASC
        FOR UPDATE
      LOOP
        EXIT WHEN v_remaining_to_deduct <= 0;

        -- Calculate quantity to take from this batch
        IF v_batch.quantity_remaining_base >= v_remaining_to_deduct THEN
          v_quantity_from_batch := v_remaining_to_deduct;
        ELSE
          v_quantity_from_batch := v_batch.quantity_remaining_base;
        END IF;

        -- Deduct from batch
        UPDATE public.product_purchases
        SET quantity_remaining_base = quantity_remaining_base - v_quantity_from_batch
        WHERE id = v_batch.id;

        -- Log batch consumption
        INSERT INTO public.purchase_batch_consumption (
          user_id,
          sale_id,
          sale_item_id,
          product_id,
          purchase_id,
          quantity_consumed_base,
          unit_cost
        ) VALUES (
          p_user_id,
          p_sale_id,
          v_sale_item_id,
          v_item_record.product_id,
          v_batch.id,
          v_quantity_from_batch,
          v_batch.unit_cost
        );

        -- Update remaining
        v_remaining_to_deduct := v_remaining_to_deduct - v_quantity_from_batch;
      END LOOP;

      -- Update product total stock to match sum of remaining purchases
      UPDATE public.products
      SET stock_quantity_base = (
        SELECT COALESCE(SUM(quantity_remaining_base), 0)
        FROM public.product_purchases
        WHERE product_id = v_item_record.product_id
          AND user_id = p_user_id
      ),
      updated_at = now()
      WHERE id = v_item_record.product_id;

    ELSE
      -- ========================================
      -- INTERNAL PRODUCT: Use standard stock
      -- ========================================

      -- Check stock availability
      IF v_product_record.stock_quantity_base < v_base_quantity THEN
        RAISE EXCEPTION 'Insufficient stock for product % (needed %, available %)',
          v_product_record.name, v_base_quantity, v_product_record.stock_quantity_base;
      END IF;

      -- Deduct stock
      UPDATE public.products
      SET stock_quantity_base = stock_quantity_base - v_base_quantity,
          updated_at = now()
      WHERE id = v_item_record.product_id;
    END IF;

    -- Log stock movement (for both types)
    INSERT INTO public.stock_movements (
      user_id,
      product_id,
      quantity_changed,
      movement_type,
      movement_date
    ) VALUES (
      p_user_id,
      v_item_record.product_id,
      -v_base_quantity, -- Negative for sale/deduction
      'sale',
      now()
    );
  END LOOP;

  -- Finalize sale
  UPDATE public.sales
  SET status = 'finalized',
      closed_at = now(),
      updated_at = now()
  WHERE id = p_sale_id;

  -- Return success
  RETURN json_build_object('ok', true, 'sale_id', p_sale_id);

EXCEPTION
  WHEN OTHERS THEN
    -- Return error with clear message
    RETURN json_build_object('ok', false, 'error', SQLERRM);
END;
$$;

-- Add helpful comment
COMMENT ON FUNCTION public.finalize_sale IS 'Finalizes a sale with FIFO inventory management for resale products. Deducts stock from purchase batches in chronological order and tracks costs for profit calculations.';

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';
