/*
  # Update RPC functions for inventory management

  1. Functions Updated
    - `deduct_stock` - Updated to return boolean and handle stock validation
    - `log_stock_movement` - Updated to return boolean for consistency
    - `add_product_purchase` - New function to handle product purchases with stock updates

  2. Changes Made
    - Drop existing functions with exact signatures to avoid return type conflicts
    - Recreate functions with proper error handling and return types
    - Add comprehensive validation for stock operations
*/

-- Drop existing functions with exact signatures to avoid return type conflicts
DROP FUNCTION IF EXISTS deduct_stock(uuid, numeric, uuid);
DROP FUNCTION IF EXISTS log_stock_movement(uuid, uuid, uuid, numeric, text);
DROP FUNCTION IF EXISTS add_product_purchase(uuid, uuid, text, text, text, numeric, boolean, date, numeric, numeric, text, date, text, text);

-- Create or replace the deduct_stock function
CREATE OR REPLACE FUNCTION deduct_stock(
  p_product_id uuid,
  p_quantity numeric,
  p_user_id uuid
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Validate inputs
  IF p_quantity <= 0 THEN
    RAISE EXCEPTION 'Quantity must be greater than zero';
  END IF;

  -- Check if product exists and belongs to user
  IF NOT EXISTS (
    SELECT 1 FROM products 
    WHERE id = p_product_id AND user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'Product not found or access denied';
  END IF;

  -- Check if there's enough stock
  IF NOT EXISTS (
    SELECT 1 FROM products 
    WHERE id = p_product_id 
    AND stock_quantity_base >= p_quantity
  ) THEN
    RAISE EXCEPTION 'Insufficient stock. Available: %, Requested: %', 
      (SELECT stock_quantity_base FROM products WHERE id = p_product_id), 
      p_quantity;
  END IF;

  -- Deduct from stock
  UPDATE products 
  SET 
    stock_quantity_base = stock_quantity_base - p_quantity,
    updated_at = now()
  WHERE id = p_product_id;

  RETURN true;
END;
$$;

-- Create or replace the log_stock_movement function
CREATE OR REPLACE FUNCTION log_stock_movement(
  p_user_id uuid,
  p_appointment_id uuid,
  p_product_id uuid,
  p_quantity_changed numeric,
  p_movement_type text
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Validate movement type
  IF p_movement_type NOT IN ('addition', 'deduction') THEN
    RAISE EXCEPTION 'Invalid movement type. Must be "addition" or "deduction"';
  END IF;

  -- Insert stock movement log
  INSERT INTO stock_movements (
    user_id,
    appointment_id,
    product_id,
    quantity_changed,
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

  RETURN true;
END;
$$;

-- Create the add_product_purchase function
CREATE OR REPLACE FUNCTION add_product_purchase(
  p_user_id uuid,
  p_product_id uuid DEFAULT NULL,
  p_product_name text DEFAULT NULL,
  p_description text DEFAULT NULL,
  p_unit_of_measure text DEFAULT NULL,
  p_price numeric DEFAULT 0,
  p_ativo boolean DEFAULT true,
  p_purchase_date date DEFAULT NULL,
  p_quantity_purchased numeric DEFAULT 0,
  p_unit_cost numeric DEFAULT 0,
  p_payment_method text DEFAULT NULL,
  p_payment_date date DEFAULT NULL,
  p_payment_status text DEFAULT 'Pendente',
  p_supplier text DEFAULT NULL
) RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_product_id uuid;
  v_purchase_id uuid;
  v_total_value numeric;
BEGIN
  -- Calculate total value
  v_total_value := p_quantity_purchased * p_unit_cost;

  -- If product_id is provided, use existing product
  IF p_product_id IS NOT NULL THEN
    -- Verify product exists and belongs to user
    IF NOT EXISTS (
      SELECT 1 FROM products 
      WHERE id = p_product_id AND user_id = p_user_id
    ) THEN
      RAISE EXCEPTION 'Product not found or access denied';
    END IF;
    
    v_product_id := p_product_id;
  ELSE
    -- Create new product
    IF p_product_name IS NULL OR p_unit_of_measure IS NULL THEN
      RAISE EXCEPTION 'Product name and unit of measure are required for new products';
    END IF;

    INSERT INTO products (
      user_id,
      name,
      description,
      unit_of_measure,
      base_unit,
      stock_quantity_base,
      price,
      ativo
    ) VALUES (
      p_user_id,
      p_product_name,
      COALESCE(p_description, ''),
      p_unit_of_measure,
      'un', -- Default base unit
      0, -- Will be updated below
      COALESCE(p_price, 0),
      COALESCE(p_ativo, true)
    ) RETURNING id INTO v_product_id;
  END IF;

  -- Create purchase record
  INSERT INTO product_purchases (
    user_id,
    product_id,
    purchase_date,
    quantity_purchased,
    unit_cost,
    total_value,
    payment_method,
    payment_date,
    payment_status,
    supplier
  ) VALUES (
    p_user_id,
    v_product_id,
    COALESCE(p_purchase_date, CURRENT_DATE),
    p_quantity_purchased,
    p_unit_cost,
    v_total_value,
    p_payment_method,
    p_payment_date,
    COALESCE(p_payment_status, 'Pendente'),
    p_supplier
  ) RETURNING id INTO v_purchase_id;

  -- Update product stock
  UPDATE products 
  SET 
    stock_quantity = stock_quantity + p_quantity_purchased,
    stock_quantity_base = stock_quantity_base + p_quantity_purchased,
    updated_at = now()
  WHERE id = v_product_id;

  -- Log stock movement
  INSERT INTO stock_movements (
    user_id,
    product_id,
    quantity_changed,
    movement_type,
    movement_date
  ) VALUES (
    p_user_id,
    v_product_id,
    p_quantity_purchased,
    'addition',
    now()
  );

  -- Return success with IDs
  RETURN json_build_object(
    'success', true,
    'product_id', v_product_id,
    'purchase_id', v_purchase_id,
    'total_value', v_total_value
  );
END;
$$;