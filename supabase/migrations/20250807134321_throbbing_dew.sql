/*
  # Add professional_id to appointments table

  1. Changes
    - Add `professional_id` column to `appointments` table
    - Set up foreign key relationship with `staff` table
    - Update existing appointments to have null professional_id (backward compatibility)

  2. Security
    - No changes to RLS policies needed as professional_id is optional
*/

-- Add professional_id column to appointments table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'appointments' AND column_name = 'professional_id'
  ) THEN
    ALTER TABLE appointments ADD COLUMN professional_id uuid;
  END IF;
END $$;

-- Add foreign key constraint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'appointments_professional_id_fkey'
  ) THEN
    ALTER TABLE appointments 
    ADD CONSTRAINT appointments_professional_id_fkey 
    FOREIGN KEY (professional_id) REFERENCES staff(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Add index for better query performance
CREATE INDEX IF NOT EXISTS appointments_professional_id_idx ON appointments(professional_id);