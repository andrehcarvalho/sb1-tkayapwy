/*
  # Add country field to profiles table

  1. Changes
    - Add `country` column to `profiles` table with default value 'BR' (Brazil)
    - This will be used for phone number normalization and formatting

  2. Notes
    - Default country is set to 'BR' for existing users
    - New users will have country set during signup
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'country'
  ) THEN
    ALTER TABLE profiles ADD COLUMN country text DEFAULT 'BR';
  END IF;
END $$;