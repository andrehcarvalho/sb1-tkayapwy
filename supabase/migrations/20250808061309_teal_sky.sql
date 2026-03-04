/*
  # Create monthly fixed costs table

  1. New Tables
    - `monthly_fixed_costs`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to auth.users)
      - `fixed_cost_type_id` (uuid, foreign key to fixed_cost_types)
      - `month` (integer, 1-12)
      - `year` (integer)
      - `value` (numeric, default 0)
      - `due_date` (date, nullable)
      - `payment_method` (text, nullable)
      - `is_paid` (boolean, default false)
      - `observations` (text, nullable)
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

  2. Security
    - Enable RLS on `monthly_fixed_costs` table
    - Add policies for authenticated users to manage their own monthly costs

  3. Constraints
    - Unique constraint on (fixed_cost_type_id, month, year)
    - Check constraints for month (1-12) and year (> 2000)
    - Check constraint for payment methods
*/

-- Create monthly_fixed_costs table
CREATE TABLE IF NOT EXISTS monthly_fixed_costs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  fixed_cost_type_id uuid NOT NULL REFERENCES fixed_cost_types(id) ON DELETE CASCADE,
  month integer NOT NULL CHECK (month >= 1 AND month <= 12),
  year integer NOT NULL CHECK (year >= 2000 AND year <= 2100),
  value numeric DEFAULT 0 NOT NULL CHECK (value >= 0),
  due_date date,
  payment_method text CHECK (payment_method IN ('Dinheiro', 'PIX', 'Cartão de Débito', 'Cartão de Crédito', 'Boleto', 'Transferência')),
  is_paid boolean DEFAULT false NOT NULL,
  observations text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  -- Ensure only one entry per cost type per month/year
  UNIQUE(fixed_cost_type_id, month, year)
);

-- Enable Row Level Security
ALTER TABLE monthly_fixed_costs ENABLE ROW LEVEL SECURITY;

-- Create policies for monthly_fixed_costs
CREATE POLICY "Users can create their own monthly fixed costs"
  ON monthly_fixed_costs
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own monthly fixed costs"
  ON monthly_fixed_costs
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own monthly fixed costs"
  ON monthly_fixed_costs
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own monthly fixed costs"
  ON monthly_fixed_costs
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS monthly_fixed_costs_user_id_idx ON monthly_fixed_costs(user_id);
CREATE INDEX IF NOT EXISTS monthly_fixed_costs_type_id_idx ON monthly_fixed_costs(fixed_cost_type_id);
CREATE INDEX IF NOT EXISTS monthly_fixed_costs_month_year_idx ON monthly_fixed_costs(month, year);
CREATE INDEX IF NOT EXISTS monthly_fixed_costs_is_paid_idx ON monthly_fixed_costs(is_paid);

-- Create updated_at trigger
CREATE TRIGGER monthly_fixed_costs_updated_at
  BEFORE UPDATE ON monthly_fixed_costs
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at();