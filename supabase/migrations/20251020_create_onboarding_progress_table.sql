/*
  # Create Onboarding Progress Table

  1. New Tables
    - `onboarding_progress`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to auth.users)
      - `step_id` (text) - identifier for each onboarding step
      - `completed` (boolean) - whether step is completed
      - `completed_at` (timestamptz) - when step was completed
      - `created_at` (timestamptz) - record creation timestamp
      - `updated_at` (timestamptz) - record update timestamp

  2. Security
    - Enable RLS on `onboarding_progress` table
    - Add policies for authenticated users to:
      - Read their own progress records
      - Insert their own progress records
      - Update their own progress records

  3. Indexes
    - Index on user_id for fast lookups
    - Unique constraint on (user_id, step_id) to prevent duplicates
*/

-- Create the onboarding_progress table
CREATE TABLE IF NOT EXISTS onboarding_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  step_id text NOT NULL,
  completed boolean DEFAULT false,
  completed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT unique_user_step UNIQUE (user_id, step_id)
);

-- Create index on user_id for performance
CREATE INDEX IF NOT EXISTS idx_onboarding_progress_user_id
  ON onboarding_progress(user_id);

-- Enable RLS
ALTER TABLE onboarding_progress ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read their own progress
CREATE POLICY "Users can read own onboarding progress"
  ON onboarding_progress
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own progress
CREATE POLICY "Users can insert own onboarding progress"
  ON onboarding_progress
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own progress
CREATE POLICY "Users can update own onboarding progress"
  ON onboarding_progress
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_onboarding_progress_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update updated_at
DROP TRIGGER IF EXISTS update_onboarding_progress_updated_at_trigger ON onboarding_progress;
CREATE TRIGGER update_onboarding_progress_updated_at_trigger
  BEFORE UPDATE ON onboarding_progress
  FOR EACH ROW
  EXECUTE FUNCTION update_onboarding_progress_updated_at();
