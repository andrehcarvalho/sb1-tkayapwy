/*
  # Fix sale_items table schema
  
  1. Purpose
    - Add missing columns to sale_items table
    - Ensure compatibility with finalize_sale function
    - Add proper constraints
  
  2. New Columns (if not exist)
    - sold_unit: Unit in which product was sold (for FIFO)
    - cost_price: FIFO-calculated cost per unit
    - total_price: Pre-calculated total (quantity * unit_price)
  
  3. Constraints
    - sold_unit must be valid unit type
    - total_price must be non-negative
    - cost_price must be non-negative when not null
*/

-- Add sold_unit column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sale_items' AND column_name = 'sold_unit'
  ) THEN
    ALTER TABLE public.sale_items ADD COLUMN sold_unit text NOT NULL DEFAULT 'un';
    
    -- Add check constraint for valid sold_unit values
    ALTER TABLE public.sale_items 
    ADD CONSTRAINT sale_items_sold_unit_check 
    CHECK (sold_unit IN ('g', 'kg', 'ml', 'l', 'un', 'display_unit'));
    
    RAISE NOTICE 'Added sold_unit column to sale_items';
  END IF;
END $$;

-- Add cost_price column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sale_items' AND column_name = 'cost_price'
  ) THEN
    ALTER TABLE public.sale_items ADD COLUMN cost_price numeric;
    
    -- Add check constraint for cost_price
    ALTER TABLE public.sale_items 
    ADD CONSTRAINT sale_items_cost_price_check 
    CHECK (cost_price IS NULL OR cost_price >= 0);
    
    COMMENT ON COLUMN public.sale_items.cost_price IS 'FIFO-calculated cost per unit from inventory purchases. Used for profit margin calculations.';
    
    RAISE NOTICE 'Added cost_price column to sale_items';
  END IF;
END $$;

-- Add total_price column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sale_items' AND column_name = 'total_price'
  ) THEN
    ALTER TABLE public.sale_items ADD COLUMN total_price numeric NOT NULL DEFAULT 0;
    
    -- Add check constraint for total_price
    ALTER TABLE public.sale_items 
    ADD CONSTRAINT sale_items_total_price_check 
    CHECK (total_price >= 0);
    
    COMMENT ON COLUMN public.sale_items.total_price IS 'Pre-calculated total: quantity * unit_price. Updated automatically.';
    
    RAISE NOTICE 'Added total_price column to sale_items';
  END IF;
END $$;

-- Backfill total_price for existing records
UPDATE public.sale_items
SET total_price = COALESCE(quantity, 0) * COALESCE(unit_price, 0)
WHERE total_price = 0 OR total_price IS NULL;

-- Notify completion
DO $$
BEGIN
  RAISE NOTICE 'sale_items schema fix completed successfully';
  RAISE NOTICE 'Updated % rows with calculated total_price', (
    SELECT COUNT(*) FROM sale_items WHERE total_price > 0
  );
END $$;
