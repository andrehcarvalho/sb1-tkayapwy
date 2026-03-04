/*
  # Create fixed cost types table

  1. New Tables
    - `fixed_cost_types`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to auth.users)
      - `name` (text, not null) - Name of the fixed cost (e.g., "Aluguel", "Energia Elétrica")
      - `category` (text, not null) - Category: Infraestrutura, Funcionário, Serviços, Outros
      - `created_at` (timestamp)
      - `updated_at` (timestamp)

  2. Security
    - Enable RLS on `fixed_cost_types` table
    - Add policies for authenticated users to manage their own cost types
*/

-- Create fixed_cost_types table
CREATE TABLE IF NOT EXISTS fixed_cost_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('Infraestrutura', 'Funcionário', 'Serviços', 'Outros')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE fixed_cost_types ENABLE ROW LEVEL SECURITY;

-- Create policies for fixed_cost_types
CREATE POLICY "Users can create their own fixed cost types"
  ON fixed_cost_types
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own fixed cost types"
  ON fixed_cost_types
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own fixed cost types"
  ON fixed_cost_types
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own fixed cost types"
  ON fixed_cost_types
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS fixed_cost_types_user_id_idx ON fixed_cost_types(user_id);
CREATE INDEX IF NOT EXISTS fixed_cost_types_category_idx ON fixed_cost_types(category);

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER fixed_cost_types_updated_at
  BEFORE UPDATE ON fixed_cost_types
  FOR EACH ROW
  EXECUTE FUNCTION handle_updated_at();