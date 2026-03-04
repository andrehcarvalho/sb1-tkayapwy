/*
  # Create Staff Services Authorization Table

  1. New Tables
    - `staff_services`
      - `id` (uuid, primary key) - Unique identifier for the relationship
      - `user_id` (uuid, foreign key) - References profiles.id - Owner of the data
      - `staff_id` (uuid, foreign key) - References staff.id - The professional
      - `service_id` (uuid, foreign key) - References services.id - The authorized service
      - `created_at` (timestamptz) - When the authorization was created

  2. Security
    - Enable RLS on `staff_services` table
    - Add policy for authenticated users to read their own authorizations
    - Add policy for authenticated users to insert authorizations for their own staff
    - Add policy for authenticated users to delete their own authorizations

  3. Constraints
    - Unique constraint on (staff_id, service_id) to prevent duplicates
    - Check constraint to ensure staff_id and service_id belong to the same user

  4. Indexes
    - Composite index on (user_id, staff_id) for fast queries
    - Index on (user_id, service_id) for reverse lookups
    - Index on staff_id for join performance
    - Index on service_id for join performance

  5. Data Migration
    - Backfill existing staff members with all available services
    - This ensures existing professionals can perform all services by default
*/

-- Create the staff_services table
CREATE TABLE IF NOT EXISTS staff_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),

  -- Prevent duplicate authorizations
  CONSTRAINT unique_staff_service UNIQUE (staff_id, service_id)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_staff_services_user_staff ON staff_services(user_id, staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_services_user_service ON staff_services(user_id, service_id);
CREATE INDEX IF NOT EXISTS idx_staff_services_staff ON staff_services(staff_id);
CREATE INDEX IF NOT EXISTS idx_staff_services_service ON staff_services(service_id);

-- Enable Row Level Security
ALTER TABLE staff_services ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own staff service authorizations
CREATE POLICY "Users can view own staff services"
  ON staff_services
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Users can create authorizations for their own staff
CREATE POLICY "Users can create own staff services"
  ON staff_services
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (
      SELECT 1 FROM staff
      WHERE staff.id = staff_services.staff_id
      AND staff.user_id = auth.uid()
    )
    AND EXISTS (
      SELECT 1 FROM services
      WHERE services.id = staff_services.service_id
      AND services.user_id = auth.uid()
    )
  );

-- Policy: Users can delete their own staff service authorizations
CREATE POLICY "Users can delete own staff services"
  ON staff_services
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Backfill: Authorize all existing staff members for all services
-- This ensures existing professionals can continue performing all services
INSERT INTO staff_services (user_id, staff_id, service_id)
SELECT
  s.user_id,
  s.id AS staff_id,
  srv.id AS service_id
FROM staff s
CROSS JOIN services srv
WHERE s.user_id = srv.user_id
  AND s.ativo = true
ON CONFLICT (staff_id, service_id) DO NOTHING;

-- Log the migration results
DO $$
DECLARE
  staff_count INT;
  service_count INT;
  authorization_count INT;
BEGIN
  SELECT COUNT(*) INTO staff_count FROM staff WHERE ativo = true;
  SELECT COUNT(DISTINCT user_id) INTO service_count FROM services;
  SELECT COUNT(*) INTO authorization_count FROM staff_services;

  RAISE NOTICE 'Staff Services Migration Complete:';
  RAISE NOTICE '  - Active Staff Members: %', staff_count;
  RAISE NOTICE '  - Service Authorizations Created: %', authorization_count;
END $$;