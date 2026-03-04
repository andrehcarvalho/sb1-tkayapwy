/*
  # Add Technical Notes Field to Clients Table

  This migration adds the `technical_notes` field to the clients table.
  This field will store free-form information about the client such as:
  - Hair color formulas used
  - Product preferences
  - Allergies or sensitivities
  - Service preferences
  - Any other relevant technical information

  ## Changes
  - Add `technical_notes` column as TEXT type (nullable)
  - Column has a suggested limit of 1000 characters enforced at application level
  - This field is optional and will not affect existing client records

  ## Security
  - No RLS policy changes needed - existing policies automatically protect this field
  - Field is nullable to ensure backward compatibility with existing records
*/

-- Add the technical_notes column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'clients'
    AND column_name = 'technical_notes'
  ) THEN
    ALTER TABLE clients ADD COLUMN technical_notes text;

    -- Add a comment for documentation
    COMMENT ON COLUMN clients.technical_notes IS 'Technical information about the client such as color formulas, product preferences, allergies, and service notes';

    RAISE NOTICE 'Successfully added technical_notes column to clients table';
  ELSE
    RAISE NOTICE 'Column technical_notes already exists in clients table';
  END IF;
END $$;

-- Verify the column was added successfully
DO $$
DECLARE
  column_exists boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 'clients'
    AND column_name = 'technical_notes'
  ) INTO column_exists;

  IF NOT column_exists THEN
    RAISE EXCEPTION 'Failed to add technical_notes column to clients table';
  END IF;

  RAISE NOTICE 'Verification complete: technical_notes column exists in clients table';
END $$;
