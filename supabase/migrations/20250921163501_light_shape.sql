/*
  # Remove unused columns from service_products table

  1. Columns to Remove
    - `control_type` - No longer used for persistence, suggestions default to 'per_attendance'
    - `quantity_used` - No longer used for persistence, quantities stored in appointments

  2. Purpose
    - Clean up service_products table to serve only as product suggestions
    - Remove columns that were causing query errors and confusion
    - Simplify the data model by storing control logic in appointments only

  3. Impact
    - service_products table will only contain: id, user_id, service_id, product_id, created_at, updated_at
    - All product usage control and quantities are managed through appointments.products_used
    - Product suggestions will default to 'per_attendance' control type in application logic
*/

-- Remove control_type column from service_products table
ALTER TABLE service_products 
DROP COLUMN IF EXISTS control_type;

-- Remove quantity_used column from service_products table  
ALTER TABLE service_products 
DROP COLUMN IF EXISTS quantity_used;

-- Verify the columns have been removed
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'service_products' AND column_name IN ('control_type', 'quantity_used')
  ) THEN
    RAISE EXCEPTION 'Failed to remove columns from service_products table';
  ELSE
    RAISE NOTICE 'Successfully removed control_type and quantity_used columns from service_products table';
  END IF;
END $$;