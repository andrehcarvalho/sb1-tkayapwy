/*
  # Add language column to profiles table

  1. New Columns
    - `language` (text, default 'pt')
      - Stores user's preferred language
      - Valid values: 'pt', 'en', 'es'

  2. Security
    - Maintain existing RLS policies
    - Users can update their own language preference

  3. Changes
    - Add language column with check constraint
    - Set default value to 'pt' (Portuguese)
*/

-- Add language column to profiles table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'language'
  ) THEN
    ALTER TABLE profiles ADD COLUMN language text DEFAULT 'pt';
  END IF;
END $$;

-- Add check constraint for valid language values
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.constraint_column_usage
    WHERE table_name = 'profiles' AND constraint_name = 'profiles_language_check'
  ) THEN
    ALTER TABLE profiles ADD CONSTRAINT profiles_language_check 
    CHECK (language = ANY (ARRAY['pt'::text, 'en'::text, 'es'::text]));
  END IF;
END $$;