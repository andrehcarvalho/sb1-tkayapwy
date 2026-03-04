/*
  # Update RPC functions for inventory management

  1. Functions Updated
    - `deduct_stock` - Updated to return JSON with success status and messages
    - `log_stock_movement` - Updated to return JSON with success status
    - `add_product_purchase` - New function for handling product purchases with stock updates

  2. Changes Made
    - Drop existing functions to avoid return type conflicts
    - Recreate functions with improved error handling and JSON responses
    - Add comprehensive validation and transaction safety
*/

-- Drop existing functions with all possible signatures to avoid conflicts
DROP FUNCTION IF EXISTS deduct_stock CASCADE;
DROP FUNCTION IF EXISTS log_stock_movement CASCADE;
DROP FUNCTION IF EXISTS add_product_purchase CASCADE;

-- Recreate deduct_stock function with JSON return type
CREATE OR REPLACE FUNCTION deduct_stock(
  p_product_id uuid,
  p_quantity numeric,
  p_user_id uuid
) RETURNS json AS $$
DECLARE
  current_stock numeric;
  product_name text;
BEGIN
  -- Get current stock and product name
  SELECT stock_quantity_base, name INTO current_stock, product_name
  FROM products 
  WHERE id = p_product_id AND user_id = p_user_id;
  
  -- Check if product exists
  IF NOT FOUND THEN
    RETURN json_build_object(
      'success', false,
      'error', 'Produto não encontrado'
    );
  END IF;
  
  -- Check if there's enough stock
  IF current_stock < p_quantity THEN
    RETURN json_build_object(
      'success', false,
      'error', format('Estoque insuficiente. Disponível: %s, Solicitado: %s', current_stock, p_quantity),
      'available_stock', current_stock,
      'requested_quantity', p_quantity
    );
  END IF;
  
  -- Update stock
  UPDATE products 
  SET 
    stock_quantity_base = stock_quantity_base - p_quantity,
    updated_at = now()
  WHERE id = p_product_id AND user_id = p_user_id;
  
  -- Return success
  RETURN json_build_object(
    'success', true,
    'message', format('Estoque de %s reduzido em %s unidades', product_name, p_quantity),
    'previous_stock', current_stock,
    'deducted_quantity', p_quantity,
    'new_stock', current_stock - p_quantity
  );
  
EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object(
      'success', false,
      'error', format('Erro ao deduzir estoque: %s', SQLERRM)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recreate log_stock_movement function with JSON return type
CREATE OR REPLACE FUNCTION log_stock_movement(
  p_user_id uuid,
  p_appointment_id uuid,
  p_product_id uuid,
  p_quantity_changed numeric,
  p_movement_type text
) RETURNS json AS $$
BEGIN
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
  
  -- Return success
  RETURN json_build_object(
    'success', true,
    'message', format('Movimentação de estoque registrada: %s %s unidades', p_movement_type, p_quantity_changed)
  );
  
EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object(
      'success', false,
      'error', format('Erro ao registrar movimentação: %s', SQLERRM)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create add_product_purchase function for handling product purchases
CREATE OR REPLACE FUNCTION add_product_purchase(
  p_user_id uuid,
  p_product_id uuid DEFAULT NULL,
  p_product_name text DEFAULT NULL,
  p_description text DEFAULT NULL,
  p_unit_of_measure text DEFAULT NULL,
  p_price numeric DEFAULT NULL,
  p_ativo boolean DEFAULT true,
  p_purchase_date date DEFAULT NULL,
  p_quantity_purchased numeric DEFAULT NULL,
  p_unit_cost numeric DEFAULT NULL,
  p_payment_method text DEFAULT NULL,
  p_payment_date date DEFAULT NULL,
  p_payment_status text DEFAULT NULL,
  p_supplier text DEFAULT NULL
) RETURNS json AS $$
DECLARE
  v_product_id uuid;
  v_purchase_id uuid;
  v_total_value numeric;
BEGIN
  -- Calculate total value
  v_total_value := COALESCE(p_quantity_purchased, 0) * COALESCE(p_unit_cost, 0);
  
  -- If product_id is provided, use existing product
  IF p_product_id IS NOT NULL THEN
    v_product_id := p_product_id;
    
    -- Update stock for existing product
    UPDATE products 
    SET 
      stock_quantity_base = stock_quantity_base + COALESCE(p_quantity_purchased, 0),
      updated_at = now()
    WHERE id = p_product_id AND user_id = p_user_id;
    
    IF NOT FOUND THEN
      RETURN json_build_object(
        'success', false,
        'error', 'Produto não encontrado'
      );
    END IF;
  ELSE
    -- Create new product
    IF p_product_name IS NULL OR p_unit_of_measure IS NULL OR p_price IS NULL THEN
      RETURN json_build_object(
        'success', false,
        'error', 'Nome, unidade de medida e preço são obrigatórios para novos produtos'
      );
    END IF;
    
    INSERT INTO products (
      user_id,
      name,
      description,
      unit_of_measure,
      stock_quantity,
      stock_quantity_base,
      base_unit,
      price,
      ativo
    ) VALUES (
      p_user_id,
      p_product_name,
      COALESCE(p_description, ''),
      p_unit_of_measure,
      COALESCE(p_quantity_purchased, 0),
      COALESCE(p_quantity_purchased, 0),
      'un', -- Default base unit
      p_price,
      COALESCE(p_ativo, true)
    ) RETURNING id INTO v_product_id;
  END IF;
  
  -- Insert purchase record if purchase data is provided
  IF p_purchase_date IS NOT NULL AND p_quantity_purchased IS NOT NULL AND p_unit_cost IS NOT NULL THEN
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
      p_purchase_date,
      p_quantity_purchased,
      p_unit_cost,
      v_total_value,
      COALESCE(p_payment_method, 'Outro'),
      p_payment_date,
      COALESCE(p_payment_status, 'Pendente'),
      p_supplier
    ) RETURNING id INTO v_purchase_id;
  END IF;
  
  -- Return success
  RETURN json_build_object(
    'success', true,
    'message', 'Produto e compra registrados com sucesso',
    'product_id', v_product_id,
    'purchase_id', v_purchase_id,
    'total_value', v_total_value
  );
  
EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object(
      'success', false,
      'error', format('Erro ao processar compra: %s', SQLERRM)
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;