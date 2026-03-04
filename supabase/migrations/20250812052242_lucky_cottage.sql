/*
  # Add discount_value column to appointments table

  1. New Columns
    - `discount_value` (numeric, default 0)
      - Stores discount amount applied to appointments
      - Cannot be negative
      - Defaults to 0 for existing records

  2. Security
    - No RLS changes needed (inherits from appointments table)

  3. Data Integrity
    - Add check constraint to ensure discount_value >= 0
    - Set default value to 0 for existing records
*/

-- Add discount_value column to appointments table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'appointments' AND column_name = 'discount_value'
  ) THEN
    ALTER TABLE appointments ADD COLUMN discount_value numeric DEFAULT 0 NOT NULL;
  END IF;
END $$;

-- Add check constraint to ensure discount_value is not negative
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'appointments_discount_value_check'
  ) THEN
    ALTER TABLE appointments ADD CONSTRAINT appointments_discount_value_check CHECK (discount_value >= 0);
  END IF;
END $$;