/*
  # Create deleted_fixed_costs table

  1. New Tables
    - `deleted_fixed_costs`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to auth.users)
      - `fixed_cost_type_id` (uuid, foreign key to fixed_cost_types)
      - `month` (integer, 1-12)
      - `year` (integer, 2000-2100)
      - `deleted_at` (timestamp with time zone, default now())

  2. Security
    - Enable RLS on `deleted_fixed_costs` table
    - Add policy for users to read their own deleted fixed costs
    - Add policy for users to insert their own deleted fixed costs

  3. Constraints
    - Unique constraint on (user_id, fixed_cost_type_id, month, year)
    - Check constraints for month (1-12) and year (2000-2100)
*/

CREATE TABLE IF NOT EXISTS deleted_fixed_costs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  fixed_cost_type_id uuid NOT NULL REFERENCES fixed_cost_types(id) ON DELETE CASCADE,
  month integer NOT NULL,
  year integer NOT NULL,
  deleted_at timestamptz DEFAULT now(),
  CONSTRAINT deleted_fixed_costs_month_check CHECK (month >= 1 AND month <= 12),
  CONSTRAINT deleted_fixed_costs_year_check CHECK (year >= 2000 AND year <= 2100),
  CONSTRAINT deleted_fixed_costs_unique UNIQUE (user_id, fixed_cost_type_id, month, year)
);

-- Enable RLS
ALTER TABLE deleted_fixed_costs ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Users can view their own deleted fixed costs"
  ON deleted_fixed_costs
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own deleted fixed costs"
  ON deleted_fixed_costs
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Indexes for better performance
CREATE INDEX IF NOT EXISTS deleted_fixed_costs_user_id_idx ON deleted_fixed_costs(user_id);
CREATE INDEX IF NOT EXISTS deleted_fixed_costs_type_month_year_idx ON deleted_fixed_costs(fixed_cost_type_id, month, year);