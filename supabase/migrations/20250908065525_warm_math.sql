/*
  # Fix finalize_sale RPC function

  1. Validation
    - Check that sale has items before processing
    - Validate sale ownership and status

  2. Stock Management
    - Convert sold_unit to base_unit for stock deduction
    - Log stock movements with correct quantities
    - Use proper transaction handling

  3. Error Handling
    - Return clear error messages
    - Use proper exception handling
*/

CREATE OR REPLACE FUNCTION finalize_sale(
  p_user_id uuid,
  p_sale_id uuid
) RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_sale_record sales%ROWTYPE;
  v_item_record RECORD;
  v_product_record RECORD;
  v_base_quantity numeric;
  v_conversion_factor numeric;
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
    SELECT si.product_id, si.quantity, si.sold_unit
    FROM public.sale_items si
    WHERE si.sale_id = p_sale_id
  LOOP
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

    -- Log stock movement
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