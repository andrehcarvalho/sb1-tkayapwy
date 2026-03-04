/*
  # Add Missing Notes Column to Appointments Table
  
  This migration adds the `notes` column to the appointments table.
  The column was defined in the initial schema but is missing from the actual database.
  
  ## Changes
  - Add `notes` column as TEXT type (nullable)
  - This fixes errors in staff portal functions that reference appointments.notes
*/

-- Add the notes column if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'appointments' 
    AND column_name = 'notes'
  ) THEN
    ALTER TABLE appointments ADD COLUMN notes text;
    
    -- Add a comment for documentation
    COMMENT ON COLUMN appointments.notes IS 'Additional notes or comments about the appointment';
  END IF;
END $$;

-- Verify the column was added
DO $$
DECLARE
  column_exists boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 
    FROM information_schema.columns 
    WHERE table_name = 'appointments' 
    AND column_name = 'notes'
  ) INTO column_exists;
  
  IF NOT column_exists THEN
    RAISE EXCEPTION 'Failed to add notes column to appointments table';
  END IF;
  
  RAISE NOTICE 'Successfully verified notes column exists in appointments table';
END $$;
