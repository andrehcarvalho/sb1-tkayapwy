/*
  # Add Username System to Profiles

  ## Overview
  Adds a username system to allow human-readable URLs for public booking pages.
  Instead of /book/:uuid, users will have /book/:username URLs.

  ## Changes

  1. New Columns
    - `profiles.username` (text, unique, not null)
      - Human-readable identifier for public booking URLs
      - Auto-generated from business_name if not provided
      - Must be lowercase, alphanumeric with hyphens/underscores only
      - 3-30 characters long

  2. New Functions
    - `generate_username_from_text(text)` - Normalizes text to valid username format
    - `ensure_unique_username(base_username text)` - Adds suffix if username exists
    - `auto_generate_username()` - Trigger function to set username on profile creation
    - `check_username_availability(username text)` - RPC to check if username is available

  3. Updated Functions
    - `profile_public_info(identifier text)` - Now accepts username or UUID
    - `staff_public(identifier text)` - Now accepts username or UUID

  4. Data Migration
    - Backfills usernames for all existing profiles based on business_name

  ## Security
    - Username uniqueness enforced by unique constraint
    - Reserved usernames blocked (admin, api, www, etc.)
    - RLS policies maintained for all operations
*/

-- Step 1: Add username column (temporarily nullable for migration)
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS username text;

-- Step 2: Create function to normalize text into valid username format
CREATE OR REPLACE FUNCTION generate_username_from_text(input_text text)
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  normalized text;
  reserved_words text[] := ARRAY[
    'admin', 'api', 'app', 'www', 'kllino', 'supabase',
    'dashboard', 'login', 'signup', 'auth', 'book', 'booking',
    'portal', 'staff', 'system', 'root', 'test', 'demo'
  ];
BEGIN
  -- Convert to lowercase
  normalized := lower(input_text);

  -- Replace spaces with hyphens
  normalized := regexp_replace(normalized, '\s+', '-', 'g');

  -- Remove any character that's not alphanumeric, hyphen, or underscore
  normalized := regexp_replace(normalized, '[^a-z0-9\-_]', '', 'g');

  -- Remove leading/trailing hyphens and underscores
  normalized := trim(both '-_' from normalized);

  -- Replace multiple consecutive hyphens/underscores with single hyphen
  normalized := regexp_replace(normalized, '[-_]+', '-', 'g');

  -- Truncate to 30 characters
  normalized := substring(normalized from 1 for 30);

  -- If result is empty or too short, generate random username
  IF length(normalized) < 3 THEN
    normalized := 'user-' || substr(md5(random()::text), 1, 8);
  END IF;

  -- Check if it's a reserved word
  IF normalized = ANY(reserved_words) THEN
    normalized := normalized || '-' || substr(md5(random()::text), 1, 4);
  END IF;

  RETURN normalized;
END;
$$;

-- Step 3: Create function to ensure username uniqueness
CREATE OR REPLACE FUNCTION ensure_unique_username(base_username text)
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  final_username text;
  counter int := 1;
BEGIN
  final_username := base_username;

  -- Keep trying with incremental suffixes until we find an available username
  WHILE EXISTS (SELECT 1 FROM profiles WHERE username = final_username) LOOP
    final_username := base_username || '-' || counter;
    counter := counter + 1;

    -- Safety check: prevent infinite loop
    IF counter > 1000 THEN
      -- Generate a random suffix
      final_username := base_username || '-' || substr(md5(random()::text), 1, 6);
      EXIT;
    END IF;
  END LOOP;

  RETURN final_username;
END;
$$;

-- Step 4: Backfill usernames for existing profiles
DO $$
DECLARE
  profile_record RECORD;
  base_username text;
  final_username text;
BEGIN
  FOR profile_record IN
    SELECT id, business_name, email
    FROM profiles
    WHERE username IS NULL
  LOOP
    -- Generate base username from business_name or email
    IF profile_record.business_name IS NOT NULL AND profile_record.business_name != '' THEN
      base_username := generate_username_from_text(profile_record.business_name);
    ELSE
      -- Fallback to email username part
      base_username := generate_username_from_text(split_part(profile_record.email, '@', 1));
    END IF;

    -- Ensure uniqueness
    final_username := ensure_unique_username(base_username);

    -- Update the profile
    UPDATE profiles
    SET username = final_username
    WHERE id = profile_record.id;
  END LOOP;
END $$;

-- Step 5: Make username NOT NULL and add constraints
ALTER TABLE profiles
ALTER COLUMN username SET NOT NULL;

-- Add unique constraint
ALTER TABLE profiles
ADD CONSTRAINT profiles_username_unique UNIQUE (username);

-- Add check constraint for valid format
ALTER TABLE profiles
ADD CONSTRAINT profiles_username_format CHECK (
  username ~ '^[a-z0-9][a-z0-9\-_]{1,28}[a-z0-9]$'
  AND length(username) >= 3
  AND length(username) <= 30
);

-- Create index for fast lookups
CREATE INDEX IF NOT EXISTS idx_profiles_username ON profiles(username);

-- Step 6: Create trigger function to auto-generate username on insert
CREATE OR REPLACE FUNCTION auto_generate_username()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  base_username text;
BEGIN
  -- Only generate if username is not provided
  IF NEW.username IS NULL OR NEW.username = '' THEN
    -- Try to use business_name first
    IF NEW.business_name IS NOT NULL AND NEW.business_name != '' THEN
      base_username := generate_username_from_text(NEW.business_name);
    ELSE
      -- Fallback to email username part
      base_username := generate_username_from_text(split_part(NEW.email, '@', 1));
    END IF;

    -- Ensure uniqueness
    NEW.username := ensure_unique_username(base_username);
  ELSE
    -- If username is provided, normalize it and ensure uniqueness
    base_username := generate_username_from_text(NEW.username);
    NEW.username := ensure_unique_username(base_username);
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger (only if it doesn't exist)
DROP TRIGGER IF EXISTS trigger_auto_generate_username ON profiles;
CREATE TRIGGER trigger_auto_generate_username
  BEFORE INSERT ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION auto_generate_username();

-- Step 7: Create RPC function to check username availability
CREATE OR REPLACE FUNCTION check_username_availability(desired_username text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  normalized_username text;
  is_available boolean;
BEGIN
  -- Normalize the username
  normalized_username := generate_username_from_text(desired_username);

  -- Check if it's available
  is_available := NOT EXISTS (
    SELECT 1 FROM profiles WHERE username = normalized_username
  );

  RETURN is_available;
END;
$$;

-- Step 8: Update profile_public_info to accept username or UUID
CREATE OR REPLACE FUNCTION profile_public_info(identifier text)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  profile_data json;
  user_uuid uuid;
BEGIN
  -- Try to parse as UUID first
  BEGIN
    user_uuid := identifier::uuid;

    -- Look up by UUID
    SELECT json_build_object(
      'id', p.id,
      'business_name', p.business_name,
      'username', p.username,
      'business_type', p.business_type,
      'business_phone', p.business_phone,
      'business_address', p.business_address,
      'notification_preferences', p.notification_preferences
    )
    INTO profile_data
    FROM profiles p
    WHERE p.id = user_uuid;

  EXCEPTION WHEN invalid_text_representation THEN
    -- Not a UUID, treat as username
    SELECT json_build_object(
      'id', p.id,
      'business_name', p.business_name,
      'username', p.username,
      'business_type', p.business_type,
      'business_phone', p.business_phone,
      'business_address', p.business_address,
      'notification_preferences', p.notification_preferences
    )
    INTO profile_data
    FROM profiles p
    WHERE p.username = identifier;
  END;

  RETURN profile_data;
END;
$$;

-- Step 9: Update staff_public to accept username or UUID
CREATE OR REPLACE FUNCTION staff_public(identifier text)
RETURNS TABLE (
  id uuid,
  name text,
  color text,
  services uuid[]
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  user_uuid uuid;
BEGIN
  -- Try to parse as UUID first
  BEGIN
    user_uuid := identifier::uuid;
  EXCEPTION WHEN invalid_text_representation THEN
    -- Not a UUID, look up by username
    SELECT p.id INTO user_uuid
    FROM profiles p
    WHERE p.username = identifier;
  END;

  -- Return staff for the resolved user_id
  RETURN QUERY
  SELECT s.id, s.name, s.color, s.services
  FROM staff s
  WHERE s.user_id = user_uuid;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION generate_username_from_text(text) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION ensure_unique_username(text) TO authenticated;
GRANT EXECUTE ON FUNCTION check_username_availability(text) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION profile_public_info(text) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION staff_public(text) TO authenticated, anon;