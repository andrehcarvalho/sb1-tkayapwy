/*
  # Add quantity_remaining_base to product_purchases for FIFO inventory tracking

  1. New Columns
    - `quantity_remaining_base` (numeric, not null, default 0) - Tracks remaining inventory from each purchase batch
    - This column enables FIFO (First In, First Out) inventory costing

  2. Data Migration
    - For existing purchases, set quantity_remaining_base equal to quantity_purchased_base
    - This assumes all existing purchases still have full inventory available

  3. Indexes
    - Create composite index on (product_id, purchase_date, quantity_remaining_base) for efficient FIFO queries
    - Partial index on records with remaining inventory for faster lookups

  4. Constraints
    - Add check constraint to ensure quantity_remaining_base is never negative
    - Add check constraint to ensure quantity_remaining_base <= quantity_purchased_base

  5. Notes
    - This is a critical column for FIFO cost tracking
    - When products are sold, quantity_remaining_base will be decremented
    - When quantity_remaining_base reaches 0, the purchase batch is fully consumed
*/

-- Add quantity_remaining_base column to product_purchases table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'product_purchases' AND column_name = 'quantity_remaining_base'
  ) THEN
    ALTER TABLE public.product_purchases ADD COLUMN quantity_remaining_base numeric NOT NULL DEFAULT 0;
  END IF;
END $$;

-- Migrate existing data: set quantity_remaining_base equal to quantity_purchased_base
-- This assumes all existing purchases still have full inventory
UPDATE public.product_purchases
SET quantity_remaining_base = quantity_purchased_base
WHERE quantity_remaining_base = 0 OR quantity_remaining_base IS NULL;

-- Add check constraint: quantity_remaining_base must be >= 0
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'product_purchases_quantity_remaining_non_negative'
  ) THEN
    ALTER TABLE public.product_purchases
    ADD CONSTRAINT product_purchases_quantity_remaining_non_negative
    CHECK (quantity_remaining_base >= 0);
  END IF;
END $$;

-- Add check constraint: quantity_remaining_base must be <= quantity_purchased_base
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'product_purchases_quantity_remaining_valid'
  ) THEN
    ALTER TABLE public.product_purchases
    ADD CONSTRAINT product_purchases_quantity_remaining_valid
    CHECK (quantity_remaining_base <= quantity_purchased_base);
  END IF;
END $$;

-- Create composite index for efficient FIFO queries (oldest purchases with remaining inventory first)
CREATE INDEX IF NOT EXISTS idx_product_purchases_fifo
ON public.product_purchases (product_id, purchase_date ASC, quantity_remaining_base DESC)
WHERE quantity_remaining_base > 0;

-- Create index on user_id and product_id for fast lookups
CREATE INDEX IF NOT EXISTS idx_product_purchases_user_product
ON public.product_purchases (user_id, product_id);

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';
