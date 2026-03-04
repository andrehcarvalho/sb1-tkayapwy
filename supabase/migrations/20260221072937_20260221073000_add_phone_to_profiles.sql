/*
  # Add Phone Fields to Profiles

  1. Changes
    - Add `phone` column to store user's phone number (nullable for existing users)
    - Add `phone_country` column to store country code (default 'BR' for Brazil)
    - Create index on phone column for efficient lookups

  2. Notes
    - Fields are nullable to support existing user accounts
    - New signups will be required to provide phone number via frontend validation
    - Phone will be used for WhatsApp follow-ups and important notifications
*/

-- Add phone column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'phone'
  ) THEN
    ALTER TABLE profiles ADD COLUMN phone text;
    COMMENT ON COLUMN profiles.phone IS 'User phone number for WhatsApp and notifications';
  END IF;
END $$;

-- Add phone_country column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'phone_country'
  ) THEN
    ALTER TABLE profiles ADD COLUMN phone_country text DEFAULT 'BR';
    COMMENT ON COLUMN profiles.phone_country IS 'Country code for phone number (ISO 3166-1 alpha-2)';
  END IF;
END $$;

-- Create index for phone lookups
CREATE INDEX IF NOT EXISTS idx_profiles_phone ON profiles(phone) WHERE phone IS NOT NULL;