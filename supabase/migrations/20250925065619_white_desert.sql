/*
  # Seed Default Salon Hours

  1. Function to Create Default Hours
    - Creates a function to insert default salon hours for new users
    - Sunday/Monday: closed (is_open = false)
    - Tuesday-Saturday: open 09:00-19:00

  2. Trigger on Profile Creation
    - Automatically creates default salon hours when a new profile is created
    - Ensures public booking has baseline schedule from the start
*/

-- Function to create default salon hours for a user
CREATE OR REPLACE FUNCTION create_default_salon_hours(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Check if salon hours already exist for this user
  IF EXISTS (
    SELECT 1 FROM salon_hours WHERE user_id = p_user_id LIMIT 1
  ) THEN
    RETURN; -- Hours already exist, don't create defaults
  END IF;

  -- Insert default salon hours
  INSERT INTO salon_hours (user_id, weekday, is_open, open_time, close_time)
  VALUES
    (p_user_id, 0, false, null, null),           -- Sunday: closed
    (p_user_id, 1, false, null, null),           -- Monday: closed
    (p_user_id, 2, true, '09:00', '19:00'),      -- Tuesday: 09:00-19:00
    (p_user_id, 3, true, '09:00', '19:00'),      -- Wednesday: 09:00-19:00
    (p_user_id, 4, true, '09:00', '19:00'),      -- Thursday: 09:00-19:00
    (p_user_id, 5, true, '09:00', '19:00'),      -- Friday: 09:00-19:00
    (p_user_id, 6, true, '09:00', '19:00');      -- Saturday: 09:00-19:00
END;
$$;

-- Trigger function to create default salon hours on profile creation
CREATE OR REPLACE FUNCTION trigger_create_default_salon_hours()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Create default salon hours for the new profile
  PERFORM create_default_salon_hours(NEW.id);
  RETURN NEW;
END;
$$;

-- Create trigger on profiles table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger WHERE tgname = 'create_default_salon_hours_trigger'
  ) THEN
    CREATE TRIGGER create_default_salon_hours_trigger
      AFTER INSERT ON profiles
      FOR EACH ROW
      EXECUTE FUNCTION trigger_create_default_salon_hours();
  END IF;
END $$;

-- Create default salon hours for existing users who don't have them
DO $$
DECLARE
  profile_record RECORD;
BEGIN
  FOR profile_record IN 
    SELECT id FROM profiles 
    WHERE id NOT IN (SELECT DISTINCT user_id FROM salon_hours)
  LOOP
    PERFORM create_default_salon_hours(profile_record.id);
  END LOOP;
END $$;