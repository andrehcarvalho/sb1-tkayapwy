/*
  # Enable Realtime for Appointments Table

  1. Purpose
    - Add the appointments table to the supabase_realtime publication
    - Enable real-time updates for appointment notifications
    - Allow WebSocket subscriptions to receive immediate updates

  2. Changes
    - Add appointments table to supabase_realtime publication if not already present
    - This enables the frontend to receive real-time notifications when appointments are created, updated, or deleted

  3. Security
    - No RLS changes - only publication configuration
    - Realtime subscriptions still respect RLS policies
*/

-- Add appointments table to the realtime publication
DO $$
BEGIN
  -- Check if the publication exists (it should, created by Supabase)
  IF EXISTS (
    SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
  ) THEN
    -- Add appointments table to publication if not already added
    -- This is idempotent - won't fail if already added
    ALTER PUBLICATION supabase_realtime ADD TABLE appointments;
    RAISE NOTICE 'Added appointments table to supabase_realtime publication';
  ELSE
    RAISE NOTICE 'supabase_realtime publication does not exist - skipping';
  END IF;
EXCEPTION
  WHEN duplicate_object THEN
    RAISE NOTICE 'appointments table already in supabase_realtime publication';
  WHEN OTHERS THEN
    RAISE NOTICE 'Error adding appointments to publication: %', SQLERRM;
END $$;
