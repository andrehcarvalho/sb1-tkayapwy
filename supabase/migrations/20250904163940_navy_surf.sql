/*
  # Add Product Inventory Columns

  1. New Columns
    - `base_unit` (text, not null): canonical unit for all calculations (g, ml, un)
    - `unit_size_in_base` (numeric, nullable): how many base units per display unit
    - `display_unit_label` (text, nullable): label for display units (bottle, box, pack)
    - `stock_quantity_base` (numeric, not null, default 0): stock in base units only

  2. Constraints
    - `base_unit` must be one of: g, ml, un
    - `unit_size_in_base` must be positive when not null
    - `stock_quantity_base` cannot be negative

  3. Legacy Fields
    - Keep `stock_quantity` and `unit_of_measure` for migration purposes
    - These will no longer be used by the application after migration
*/

-- Add new inventory columns to products table
ALTER TABLE products 
ADD COLUMN IF NOT EXISTS base_unit text NOT NULL DEFAULT 'un',
ADD COLUMN IF NOT EXISTS unit_size_in_base numeric,
ADD COLUMN IF NOT EXISTS display_unit_label text,
ADD COLUMN IF NOT EXISTS stock_quantity_base numeric NOT NULL DEFAULT 0;

-- Add constraints for data integrity
DO $$
BEGIN
  -- Constraint for base_unit values
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE table_name = 'products' AND constraint_name = 'products_base_unit_check'
  ) THEN
    ALTER TABLE products 
    ADD CONSTRAINT products_base_unit_check 
    CHECK (base_unit IN ('g', 'ml', 'un'));
  END IF;

  -- Constraint for unit_size_in_base (must be positive when not null)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE table_name = 'products' AND constraint_name = 'products_unit_size_in_base_check'
  ) THEN
    ALTER TABLE products 
    ADD CONSTRAINT products_unit_size_in_base_check 
    CHECK (unit_size_in_base IS NULL OR unit_size_in_base > 0);
  END IF;

  -- Constraint for stock_quantity_base (cannot be negative)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE table_name = 'products' AND constraint_name = 'products_stock_quantity_base_check'
  ) THEN
    ALTER TABLE products 
    ADD CONSTRAINT products_stock_quantity_base_check 
    CHECK (stock_quantity_base >= 0);
  END IF;
END $$;

-- Create index for better performance on base_unit queries
CREATE INDEX IF NOT EXISTS products_base_unit_idx ON products(base_unit);
CREATE INDEX IF NOT EXISTS products_stock_quantity_base_idx ON products(stock_quantity_base);