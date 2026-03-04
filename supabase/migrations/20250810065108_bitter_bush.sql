/*
  # Fix clients phone unique constraint

  1. Changes
    - Remove old unique constraint on `phone` column only
    - Add new composite unique constraint on `(user_id, phone)`
    - This allows the same phone number to exist for different salons/users
    - Prevents duplicate phone numbers within the same salon/user

  2. Security
    - Maintains data integrity while allowing cross-salon phone reuse
    - Prevents race conditions in public booking system
*/

DO $$
BEGIN
  -- Remove old unique constraint on phone only
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'clients_phone_key'
  ) THEN
    ALTER TABLE clients DROP CONSTRAINT clients_phone_key;
    RAISE NOTICE 'Removed old clients_phone_key constraint';
  END IF;
  
  -- Add new composite unique constraint on (user_id, phone)
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'clients_user_phone_key'
  ) THEN
    ALTER TABLE clients 
      ADD CONSTRAINT clients_user_phone_key UNIQUE (user_id, phone);
    RAISE NOTICE 'Added new clients_user_phone_key constraint';
  END IF;
END $$;