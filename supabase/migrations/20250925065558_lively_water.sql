/*
  # Create Salon Scheduling Tables

  1. New Tables
    - `salon_hours`
      - `user_id` (uuid, foreign key to profiles)
      - `weekday` (int, 0-6 for Sunday-Saturday)
      - `is_open` (boolean, default false)
      - `open_time` (time without timezone)
      - `close_time` (time without timezone)
    - `salon_exceptions`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to profiles)
      - `date` (date)
      - `is_closed` (boolean, default true)
      - `open_time` (time without timezone, optional)
      - `close_time` (time without timezone, optional)
      - `note` (text, optional)
    - `staff_shifts`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to profiles)
      - `staff_id` (uuid, foreign key to staff)
      - `weekday` (int, 0-6 for Sunday-Saturday)
      - `start_time` (time without timezone)
      - `end_time` (time without timezone)
    - `staff_time_off`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to profiles)
      - `staff_id` (uuid, foreign key to staff)
      - `starts_at` (timestamptz)
      - `ends_at` (timestamptz)
      - `reason` (text, optional)

  2. Security
    - Enable RLS on all new tables
    - Add policies for authenticated users to manage their own data
    - Add policies for anon users to read public scheduling data (salon_hours, salon_exceptions, staff_shifts)
    - NO anon access to staff_time_off (internal only)

  3. Indexes
    - Performance indexes for common queries
    - Unique constraints where appropriate

  4. Check Constraints
    - Validate weekday ranges (0-6)
    - Ensure open/close times are provided when salon is open
    - Ensure start < end for time ranges
    - Validate timestamptz ranges for time off
*/

-- Create salon_hours table
CREATE TABLE IF NOT EXISTS salon_hours (
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  weekday int NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  is_open boolean NOT NULL DEFAULT false,
  open_time time,
  close_time time,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  PRIMARY KEY (user_id, weekday),
  CHECK (NOT (is_open = true AND (open_time IS NULL OR close_time IS NULL))),
  CHECK (NOT (is_open = true AND open_time >= close_time))
);

-- Create salon_exceptions table
CREATE TABLE IF NOT EXISTS salon_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  date date NOT NULL,
  is_closed boolean NOT NULL DEFAULT true,
  open_time time,
  close_time time,
  note text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (user_id, date),
  CHECK (NOT (is_closed = false AND (open_time IS NULL OR close_time IS NULL))),
  CHECK (NOT (is_closed = false AND open_time >= close_time))
);

-- Create staff_shifts table
CREATE TABLE IF NOT EXISTS staff_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  weekday int NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time time NOT NULL,
  end_time time NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CHECK (start_time < end_time)
);

-- Create staff_time_off table
CREATE TABLE IF NOT EXISTS staff_time_off (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  reason text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CHECK (starts_at < ends_at)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_salon_hours_user_weekday ON salon_hours USING btree (user_id, weekday);
CREATE INDEX IF NOT EXISTS idx_salon_exceptions_user_date ON salon_exceptions USING btree (user_id, date);
CREATE INDEX IF NOT EXISTS idx_staff_shifts_user_staff_weekday ON staff_shifts USING btree (user_id, staff_id, weekday);
CREATE INDEX IF NOT EXISTS idx_staff_time_off_user_staff_time ON staff_time_off USING btree (user_id, staff_id, starts_at, ends_at);

-- Enable RLS on all new tables
ALTER TABLE salon_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE salon_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_time_off ENABLE ROW LEVEL SECURITY;

-- RLS Policies for salon_hours
CREATE POLICY "Allow anon read for public salon hours"
  ON salon_hours
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow authenticated users to manage their salon hours"
  ON salon_hours
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- RLS Policies for salon_exceptions
CREATE POLICY "Allow anon read for public salon exceptions"
  ON salon_exceptions
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow authenticated users to manage their salon exceptions"
  ON salon_exceptions
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- RLS Policies for staff_shifts
CREATE POLICY "Allow anon read for public staff shifts"
  ON staff_shifts
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow authenticated users to manage their staff shifts"
  ON staff_shifts
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- RLS Policies for staff_time_off (NO anon access)
CREATE POLICY "Allow authenticated users to manage their staff time off"
  ON staff_time_off
  FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Add updated_at triggers for all new tables
CREATE TRIGGER salon_hours_updated_at
  BEFORE UPDATE ON salon_hours
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER salon_exceptions_updated_at
  BEFORE UPDATE ON salon_exceptions
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER staff_shifts_updated_at
  BEFORE UPDATE ON staff_shifts
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at();

CREATE TRIGGER staff_time_off_updated_at
  BEFORE UPDATE ON staff_time_off
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at();