/*
  EXECUTE THIS IN SUPABASE SQL EDITOR
  
  This adds the missing 'notes' column to the appointments table.
  This column is required by the staff portal functions.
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
    RAISE NOTICE 'Added notes column to appointments table';
  ELSE
    RAISE NOTICE 'Notes column already exists in appointments table';
  END IF;
END $$;

-- Verify the fix worked
SELECT 
  column_name, 
  data_type, 
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'appointments'
  AND column_name = 'notes';
