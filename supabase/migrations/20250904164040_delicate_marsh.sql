/*
  # Update log_stock_movement RPC Function

  1. Purpose
    - Update existing log_stock_movement function for base unit system
    - Ensure all stock movements are logged in base units
    - Maintain existing function signature for compatibility

  2. Changes
    - All quantity_changed values are assumed to be in base units
    - Add validation for movement types
    - Improve error handling and logging
*/

-- Drop and recreate log_stock_movement function
DROP FUNCTION IF EXISTS log_stock_movement(uuid, uuid, uuid, numeric, text);

CREATE OR REPLACE FUNCTION log_stock_movement(
  p_user_id uuid,
  p_appointment_id uuid DEFAULT NULL,
  p_product_id uuid DEFAULT NULL,
  p_quantity_changed numeric DEFAULT NULL,
  p_movement_type text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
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

-- Grant execute permission
GRANT EXECUTE ON FUNCTION log_stock_movement TO authenticated;
GRANT EXECUTE ON FUNCTION log_stock_movement TO anon;