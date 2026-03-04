/*
  # Create adjust_stock_manual Function

  1. Purpose
    - Allows manual adjustment of product stock quantities
    - Logs all adjustments in stock_movements table
    - Supports both additions and subtractions

  2. Parameters
    - p_user_id: User making the adjustment
    - p_product_id: Product being adjusted
    - p_quantity_changed: Amount to adjust (positive or negative)
    - p_movement_type: Type of movement (should be 'adjustment')
    - p_notes: Reason for the adjustment

  3. Security
    - Validates user ownership of product
    - Ensures stock doesn't go negative on subtractions
    - Logs all adjustments for audit trail
*/

CREATE OR REPLACE FUNCTION public.adjust_stock_manual(
  p_user_id uuid,
  p_product_id uuid,
  p_quantity_changed numeric,
  p_movement_type text,
  p_notes text DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_product_record RECORD;
  v_new_stock numeric;
BEGIN
  -- Validate required parameters
  IF p_user_id IS NULL THEN
    RETURN json_build_object('ok', false, 'error', 'User ID is required');
  END IF;

  IF p_product_id IS NULL THEN
    RETURN json_build_object('ok', false, 'error', 'Product ID is required');
  END IF;

  IF p_quantity_changed IS NULL OR p_quantity_changed = 0 THEN
    RETURN json_build_object('ok', false, 'error', 'Quantity changed must be non-zero');
  END IF;

  IF p_movement_type IS NULL OR p_movement_type != 'adjustment' THEN
    RETURN json_build_object('ok', false, 'error', 'Movement type must be adjustment');
  END IF;

  -- Get product and verify ownership
  SELECT
    id,
    name,
    stock_quantity_base,
    base_unit
  INTO v_product_record
  FROM public.products
  WHERE id = p_product_id
    AND user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN json_build_object('ok', false, 'error', 'Product not found or access denied');
  END IF;

  -- Calculate new stock
  v_new_stock := v_product_record.stock_quantity_base + p_quantity_changed;

  -- Validate new stock is not negative
  IF v_new_stock < 0 THEN
    RETURN json_build_object(
      'ok', false,
      'error', 'Adjustment would result in negative stock. Current: ' ||
               v_product_record.stock_quantity_base || ', Change: ' || p_quantity_changed
    );
  END IF;

  -- Update product stock
  UPDATE public.products
  SET
    stock_quantity_base = v_new_stock,
    updated_at = now()
  WHERE id = p_product_id;

  -- Log stock movement
  INSERT INTO public.stock_movements (
    user_id,
    product_id,
    quantity_changed,
    movement_type,
    movement_date,
    created_at
  ) VALUES (
    p_user_id,
    p_product_id,
    p_quantity_changed,
    p_movement_type,
    now(),
    now()
  );

  -- Return success
  RETURN json_build_object(
    'ok', true,
    'product_id', p_product_id,
    'new_stock', v_new_stock,
    'adjustment', p_quantity_changed
  );

EXCEPTION
  WHEN OTHERS THEN
    -- Return error with message
    RETURN json_build_object('ok', false, 'error', SQLERRM);
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.adjust_stock_manual TO authenticated;
