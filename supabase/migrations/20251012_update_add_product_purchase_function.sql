/*
  # Update add_product_purchase function to initialize quantity_remaining_base

  1. Purpose
    - Updates existing add_product_purchase RPC function to properly initialize quantity_remaining_base
    - Ensures new purchases start with full inventory available for FIFO

  2. Changes
    - Sets quantity_remaining_base = quantity_purchased_base for new purchase records
    - No other functionality changes

  3. Notes
    - This ensures FIFO logic works correctly from the start
    - Existing function signature and behavior preserved
    - Only adds initialization of the new quantity_remaining_base column
    - DROP IF EXISTS added to handle return type change
*/

-- Drop existing function if it exists (required when changing return type)
DROP FUNCTION IF EXISTS public.add_product_purchase(
  uuid, date, numeric, numeric, text, uuid, text, text, text, numeric, boolean,
  date, text, text, text, numeric, text, text, numeric, text, date
);

CREATE OR REPLACE FUNCTION public.add_product_purchase(
  p_user_id uuid,
  p_purchase_date date,
  p_quantity_purchased numeric,
  p_unit_cost numeric,
  p_payment_method text,
  p_product_id uuid DEFAULT NULL,
  p_product_name text DEFAULT NULL,
  p_description text DEFAULT NULL,
  p_unit_of_measure text DEFAULT NULL,
  p_price numeric DEFAULT 0,
  p_ativo boolean DEFAULT true,
  p_payment_date date DEFAULT NULL,
  p_payment_status text DEFAULT 'Pendente',
  p_supplier text DEFAULT NULL,
  p_base_unit text DEFAULT 'un',
  p_unit_size_in_base numeric DEFAULT NULL,
  p_display_unit_label text DEFAULT NULL,
  p_purchase_unit text DEFAULT 'un',
  p_min_stock numeric DEFAULT NULL,
  p_product_type text DEFAULT 'resale',
  p_due_date date DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_product_id uuid;
  v_quantity_purchased_base numeric;
  v_total_value numeric;
  v_purchase_id uuid;
BEGIN
  -- Calculate total_value using purchase quantity (not base quantity)
  v_total_value := p_unit_cost * p_quantity_purchased;

  -- Handle product creation or use existing
  IF p_product_id IS NULL THEN
    -- Create new product
    INSERT INTO public.products (
      user_id,
      name,
      description,
      stock_quantity,
      unit_of_measure,
      base_unit,
      unit_size_in_base,
      display_unit_label,
      stock_quantity_base,
      min_stock,
      price,
      ativo,
      product_type
    ) VALUES (
      p_user_id,
      p_product_name,
      p_description,
      0, -- Legacy field
      p_unit_of_measure,
      p_base_unit::text,
      p_unit_size_in_base,
      p_display_unit_label,
      0, -- Will be updated below
      p_min_stock,
      p_price,
      p_ativo,
      p_product_type
    )
    RETURNING id INTO v_product_id;
  ELSE
    v_product_id := p_product_id;
  END IF;

  -- Convert purchase quantity to base units for stock calculation
  CASE p_purchase_unit
    WHEN 'kg' THEN
      IF (SELECT base_unit FROM public.products WHERE id = v_product_id) != 'g' THEN
        RAISE EXCEPTION 'Cannot convert kg to non-gram base unit';
      END IF;
      v_quantity_purchased_base := p_quantity_purchased * 1000;
    WHEN 'l' THEN
      IF (SELECT base_unit FROM public.products WHERE id = v_product_id) != 'ml' THEN
        RAISE EXCEPTION 'Cannot convert liters to non-ml base unit';
      END IF;
      v_quantity_purchased_base := p_quantity_purchased * 1000;
    WHEN 'display_unit' THEN
      SELECT unit_size_in_base INTO v_quantity_purchased_base
      FROM public.products
      WHERE id = v_product_id;

      IF v_quantity_purchased_base IS NULL OR v_quantity_purchased_base <= 0 THEN
        RAISE EXCEPTION 'Product display unit not properly configured';
      END IF;

      v_quantity_purchased_base := p_quantity_purchased * v_quantity_purchased_base;
    ELSE
      -- Direct conversion (g, ml, un)
      v_quantity_purchased_base := p_quantity_purchased;
  END CASE;

  -- Insert purchase record with quantity_remaining_base initialized
  INSERT INTO public.product_purchases (
    user_id,
    product_id,
    purchase_date,
    quantity_purchased,
    unit_cost,
    payment_method,
    payment_date,
    payment_status,
    supplier,
    purchase_unit,
    quantity_purchased_base,
    quantity_remaining_base,
    total_value,
    due_date
  ) VALUES (
    p_user_id,
    v_product_id,
    p_purchase_date,
    p_quantity_purchased,
    p_unit_cost,
    p_payment_method,
    p_payment_date,
    p_payment_status,
    p_supplier,
    p_purchase_unit,
    v_quantity_purchased_base,
    v_quantity_purchased_base, -- Initialize remaining = purchased
    v_total_value,
    p_due_date
  )
  RETURNING id INTO v_purchase_id;

  -- Update product stock (base units)
  UPDATE public.products
  SET
    stock_quantity_base = stock_quantity_base + v_quantity_purchased_base,
    stock_quantity = stock_quantity + v_quantity_purchased_base -- Legacy field sync
  WHERE id = v_product_id;

  -- Return comprehensive result
  RETURN json_build_object(
    'success', true,
    'product_id', v_product_id,
    'purchase_id', v_purchase_id,
    'quantity_purchased', p_quantity_purchased,
    'quantity_purchased_base', v_quantity_purchased_base,
    'quantity_remaining_base', v_quantity_purchased_base,
    'unit_cost', p_unit_cost,
    'total_value', v_total_value,
    'due_date', p_due_date,
    'purchase_unit', p_purchase_unit
  );
END;
$$;

-- Add helpful comment
COMMENT ON FUNCTION public.add_product_purchase IS 'Adds a product purchase with FIFO inventory tracking. Initializes quantity_remaining_base for inventory deduction.';

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';
