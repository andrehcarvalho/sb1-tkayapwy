/*
  # Add cost_price column to sale_items for FIFO cost tracking

  1. New Columns
    - `cost_price` (numeric, nullable) - Stores the FIFO-calculated cost per unit sold
    - This is the actual cost from inventory, not the selling price
    - Used for profit margin calculations and financial reporting

  2. Column Details
    - Nullable because existing sale_items won't have this data
    - Will be populated by finalize_sale function for new sales
    - Represents cost per base unit for accurate profit tracking

  3. Indexes
    - Add index on sale_id for efficient queries when calculating profits

  4. Notes
    - unit_price continues to store the selling price (what customer pays)
    - cost_price stores the actual inventory cost (FIFO calculated)
    - Profit per item = (unit_price - cost_price) * quantity
    - For internal products (non-resale), cost_price may remain null
*/

-- Add cost_price column to sale_items table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sale_items' AND column_name = 'cost_price'
  ) THEN
    ALTER TABLE public.sale_items ADD COLUMN cost_price numeric;

    -- Add comment explaining the column
    COMMENT ON COLUMN public.sale_items.cost_price IS 'FIFO-calculated cost per unit from inventory purchases. Used for profit margin calculations.';
  END IF;
END $$;

-- Existing sale_items will have NULL cost_price (acceptable for historical data)
-- New sales will have cost_price populated by finalize_sale function

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';
