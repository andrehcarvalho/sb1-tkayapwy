/*
  # Create calculate_fifo_cost RPC function

  1. Purpose
    - Calculates weighted average cost for a given product quantity using FIFO logic
    - Processes purchase batches in chronological order (oldest first)
    - Returns cost per base unit and batch consumption details

  2. Parameters
    - p_user_id: User ID for security
    - p_product_id: Product to calculate cost for
    - p_quantity_needed_base: Quantity needed in base units

  3. Returns
    - JSON object with:
      - ok: boolean success indicator
      - cost_per_base_unit: weighted average cost per base unit
      - batches_consumed: array of batch details
      - error: error message if failed

  4. Algorithm
    - Fetches purchase batches ordered by purchase_date ASC (FIFO)
    - Consumes quantity from oldest batches first
    - Calculates weighted average cost across all consumed batches
    - Returns detailed breakdown of which batches would be consumed

  5. Notes
    - Does NOT modify data - only calculates costs
    - Actual inventory deduction happens in finalize_sale function
    - Validates sufficient inventory exists before calculating
*/

CREATE OR REPLACE FUNCTION public.calculate_fifo_cost(
  p_user_id uuid,
  p_product_id uuid,
  p_quantity_needed_base numeric
) RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_remaining_needed numeric;
  v_total_cost numeric := 0;
  v_batch_record RECORD;
  v_quantity_from_batch numeric;
  v_batches_consumed jsonb := '[]'::jsonb;
  v_batch_detail jsonb;
  v_total_available numeric;
BEGIN
  -- Validate inputs
  IF p_quantity_needed_base <= 0 THEN
    RETURN json_build_object(
      'ok', false,
      'error', 'Quantity must be greater than zero'
    );
  END IF;

  -- Check total available inventory
  SELECT COALESCE(SUM(quantity_remaining_base), 0) INTO v_total_available
  FROM public.product_purchases
  WHERE user_id = p_user_id
    AND product_id = p_product_id
    AND quantity_remaining_base > 0;

  IF v_total_available < p_quantity_needed_base THEN
    RETURN json_build_object(
      'ok', false,
      'error', 'Insufficient purchase inventory',
      'available', v_total_available,
      'needed', p_quantity_needed_base
    );
  END IF;

  -- Initialize remaining quantity needed
  v_remaining_needed := p_quantity_needed_base;

  -- Process purchase batches in FIFO order (oldest first)
  FOR v_batch_record IN
    SELECT
      id,
      purchase_date,
      quantity_remaining_base,
      unit_cost,
      purchase_unit
    FROM public.product_purchases
    WHERE user_id = p_user_id
      AND product_id = p_product_id
      AND quantity_remaining_base > 0
    ORDER BY purchase_date ASC, created_at ASC
  LOOP
    -- Exit if we've consumed enough
    EXIT WHEN v_remaining_needed <= 0;

    -- Calculate how much to take from this batch
    IF v_batch_record.quantity_remaining_base >= v_remaining_needed THEN
      -- This batch has enough to fulfill remaining need
      v_quantity_from_batch := v_remaining_needed;
    ELSE
      -- Take all remaining from this batch
      v_quantity_from_batch := v_batch_record.quantity_remaining_base;
    END IF;

    -- Add to total cost (quantity * unit_cost)
    v_total_cost := v_total_cost + (v_quantity_from_batch * v_batch_record.unit_cost);

    -- Record batch consumption details
    v_batch_detail := jsonb_build_object(
      'purchase_id', v_batch_record.id,
      'purchase_date', v_batch_record.purchase_date,
      'quantity_consumed', v_quantity_from_batch,
      'unit_cost', v_batch_record.unit_cost,
      'batch_cost', v_quantity_from_batch * v_batch_record.unit_cost
    );
    v_batches_consumed := v_batches_consumed || v_batch_detail;

    -- Reduce remaining needed
    v_remaining_needed := v_remaining_needed - v_quantity_from_batch;
  END LOOP;

  -- Calculate weighted average cost per base unit
  IF p_quantity_needed_base > 0 THEN
    RETURN json_build_object(
      'ok', true,
      'cost_per_base_unit', v_total_cost / p_quantity_needed_base,
      'total_cost', v_total_cost,
      'quantity_base', p_quantity_needed_base,
      'batches_consumed', v_batches_consumed
    );
  ELSE
    RETURN json_build_object(
      'ok', false,
      'error', 'Invalid quantity calculation'
    );
  END IF;

EXCEPTION
  WHEN OTHERS THEN
    RETURN json_build_object(
      'ok', false,
      'error', SQLERRM
    );
END;
$$;

-- Add helpful comment
COMMENT ON FUNCTION public.calculate_fifo_cost IS 'Calculates FIFO-based cost for a given product quantity. Returns weighted average cost per base unit and batch consumption details.';

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';
