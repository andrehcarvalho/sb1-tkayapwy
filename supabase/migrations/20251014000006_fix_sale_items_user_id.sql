/*
  # Fix sale_items user_id constraint
  
  1. Problem
    - sale_items table has user_id column with NOT NULL constraint
    - This column should not exist or should be nullable
    - sale_items are linked to sales, which have user_id
  
  2. Solution
    - Drop user_id column from sale_items if it exists
    - OR make it nullable if we need to keep it
*/

-- Check if user_id column exists and drop NOT NULL constraint
DO $$
BEGIN
  -- First try to make it nullable
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sale_items' AND column_name = 'user_id'
  ) THEN
    -- Drop NOT NULL constraint
    ALTER TABLE public.sale_items 
    ALTER COLUMN user_id DROP NOT NULL;
    
    RAISE NOTICE 'Removed NOT NULL constraint from sale_items.user_id';
    
    -- Optionally, we can drop the column entirely since it's redundant
    -- (user_id is already in sales table)
    ALTER TABLE public.sale_items 
    DROP COLUMN user_id;
    
    RAISE NOTICE 'Dropped user_id column from sale_items (redundant - use sales.user_id)';
  ELSE
    RAISE NOTICE 'user_id column does not exist in sale_items - no action needed';
  END IF;
END $$;
