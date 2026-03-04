/*
  # Backfill sales totals for existing finalized sales
  
  1. Purpose
    - Update existing finalized sales that have total = 0
    - Calculate subtotal from their sale_items
    - Calculate total considering discount
  
  2. Safety
    - Only updates finalized sales with total = 0
    - Only updates sales that actually have sale_items
    - Uses COALESCE to handle null values safely
  
  3. Impact
    - Fixes historical data
    - Makes reports accurate
    - Ensures consistency
*/

-- Update finalized sales that have zero or null total
UPDATE public.sales s
SET 
  subtotal = COALESCE((
    SELECT SUM(quantity * unit_price)
    FROM public.sale_items si
    WHERE si.sale_id = s.id
  ), 0),
  total = GREATEST(0, COALESCE((
    SELECT SUM(quantity * unit_price)
    FROM public.sale_items si
    WHERE si.sale_id = s.id
  ), 0) - COALESCE(s.discount, 0)),
  updated_at = now()
WHERE s.status = 'finalized' 
  AND (s.total = 0 OR s.total IS NULL)
  AND EXISTS (
    SELECT 1 FROM public.sale_items WHERE sale_id = s.id
  );

-- Report results
DO $$
DECLARE
  v_updated_count integer;
BEGIN
  GET DIAGNOSTICS v_updated_count = ROW_COUNT;
  RAISE NOTICE 'Backfill completed: Updated % sales with calculated totals', v_updated_count;
END $$;
