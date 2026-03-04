/*
  # Update RPC Functions for New Inventory System

  1. Updated Functions
    - `deduct_stock`: Enhanced to work with base units and better error handling
    - `log_stock_movement`: Enhanced logging with better error handling

  2. Changes Made
    - Drop existing functions to avoid return type conflicts
    - Recreate with improved logic and error handling
    - Better support for base unit inventory tracking

  3. Security
    - Functions maintain existing security model
    - Proper error handling and validation
*/

-- Drop existing functions to avoid return type conflicts
DROP FUNCTION IF EXISTS deduct_stock(uuid, numeric, uuid);
DROP FUNCTION IF EXISTS log_stock_movement(uuid, uuid, uuid, numeric, text);

-- Recreate deduct_stock function with enhanced logic
CREATE OR REPLACE FUNCTION deduct_stock(
  p_product_id uuid,
  p_quantity numeric,
  p_user_id uuid
) RETURNS void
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

  -- Update stock using base units (new system)
  UPDATE products 
  SET 
    stock_quantity_base = GREATEST(0, stock_quantity_base - p_quantity),
    updated_at = now()
  WHERE id = p_product_id AND user_id = p_user_id;

  -- Check if update affected any rows
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Failed to update product stock';
  END IF;
END;
$$;

-- Recreate log_stock_movement function with enhanced logic
CREATE OR REPLACE FUNCTION log_stock_movement(
  p_user_id uuid,
  p_appointment_id uuid,
  p_product_id uuid,
  p_quantity_changed numeric,
  p_movement_type text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Validate inputs
  IF p_quantity_changed <= 0 THEN
    RAISE EXCEPTION 'Quantity changed must be greater than zero';
  END IF;

  IF p_movement_type NOT IN ('addition', 'deduction') THEN
    RAISE EXCEPTION 'Movement type must be either addition or deduction';
  END IF;

  -- Check if product exists and belongs to user
  IF NOT EXISTS (
    SELECT 1 FROM products 
    WHERE id = p_product_id AND user_id = p_user_id
  ) THEN
    RAISE EXCEPTION 'Product not found or access denied';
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
END;
$$;