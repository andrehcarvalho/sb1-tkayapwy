-- This is the content for 20250904164040_delicate_marsh.sql

-- Drop existing functions with their exact signatures to allow return type changes
DROP FUNCTION IF EXISTS public.deduct_stock(uuid, numeric, uuid);
DROP FUNCTION IF EXISTS public.log_stock_movement(uuid, uuid, uuid, numeric, text);

-- Function to deduct stock and log movement
CREATE OR REPLACE FUNCTION public.deduct_stock(
    p_product_id uuid,
    p_quantity numeric,
    p_user_id uuid
)
RETURNS json
LANGUAGE plpgsql
AS $$
DECLARE
    current_stock numeric;
    product_base_unit text;
    product_display_unit_label text;
    product_unit_size_in_base numeric;
BEGIN
    -- Get current stock and unit info
    SELECT stock_quantity_base, base_unit, display_unit_label, unit_size_in_base
    INTO current_stock, product_base_unit, product_display_unit_label, product_unit_size_in_base
    FROM public.products
    WHERE id = p_product_id AND user_id = p_user_id;

    IF current_stock IS NULL THEN
        RETURN json_build_object('success', false, 'message', 'Product not found or does not belong to user.');
    END IF;

    IF current_stock < p_quantity THEN
        RETURN json_build_object('success', false, 'message', 'Insufficient stock. Current: ' || current_stock || ', Requested: ' || p_quantity);
    END IF;

    -- Deduct stock
    UPDATE public.products
    SET stock_quantity_base = stock_quantity_base - p_quantity
    WHERE id = p_product_id AND user_id = p_user_id;

    RETURN json_build_object('success', true, 'message', 'Stock deducted successfully.');
END;
$$;

-- Function to log stock movements
CREATE OR REPLACE FUNCTION public.log_stock_movement(
    p_user_id uuid,
    p_appointment_id uuid DEFAULT NULL,
    p_product_id uuid DEFAULT NULL,
    p_quantity_changed numeric DEFAULT NULL,
    p_movement_type text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
  v_product_name text;
BEGIN
  -- Validate required parameters
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'User ID is required';
  END IF;

  IF p_product_id IS NULL THEN
    RAISE EXCEPTION 'Product ID is required';
  END IF;

  IF p_quantity_changed IS NULL OR p_quantity_changed = 0 THEN
    RAISE EXCEPTION 'Quantity changed must be non-zero';
  END IF;

  IF p_movement_type IS NULL OR p_movement_type NOT IN ('purchase', 'deduction', 'adjustment', 'consumption') THEN
    RAISE EXCEPTION 'Movement type must be one of: purchase, deduction, adjustment, consumption';
  END IF;

  -- Verify product exists and get name for logging
  SELECT name INTO v_product_name
  FROM products
  WHERE id = p_product_id AND user_id = p_user_id;

  IF v_product_name IS NULL THEN
    RAISE EXCEPTION 'Product not found or access denied';
  END IF;

  -- Insert stock movement record (quantity in base units)
  INSERT INTO stock_movements (
    user_id,
    appointment_id,
    product_id,
    quantity_changed, -- Base units
    movement_type,
    movement_date
  ) VALUES (
    p_user_id,
    p_appointment_id,
    p_product_id,
    p_quantity_changed,
    p_movement_type,
    now()
  );

  RAISE NOTICE 'Stock movement logged: % % base units for product %',
    p_movement_type, p_quantity_changed, v_product_name;
END;
$$;

-- Grant execute permission for log_stock_movement
GRANT EXECUTE ON FUNCTION public.log_stock_movement(uuid, uuid, uuid, numeric, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.log_stock_movement(uuid, uuid, uuid, numeric, text) TO anon;

-- Grant execute permission for deduct_stock
GRANT EXECUTE ON FUNCTION public.deduct_stock(uuid, numeric, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.deduct_stock(uuid, numeric, uuid) TO anon;