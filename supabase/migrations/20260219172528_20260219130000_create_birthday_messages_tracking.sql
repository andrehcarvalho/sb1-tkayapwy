/*
  # Birthday Messages Tracking System

  1. New Tables
    - `birthday_messages`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to profiles)
      - `client_id` (uuid, foreign key to clients)
      - `sent_at` (timestamptz, when message was marked as sent)
      - `sent_year` (integer, year of the birthday)
      - `notes` (text, optional notes)
      - `created_at` (timestamptz)
      - Unique constraint on (user_id, client_id, sent_year)
      - Index on (user_id, sent_year)

  2. Schema Changes
    - Add `birthday_lookback_days` to `profiles` table
      - Default: 7 days
      - Range: 1-30 days
      - Controls how many days past birthdays remain visible

  3. Security
    - Enable RLS on `birthday_messages` table
    - Add policies for authenticated users to manage their own records
*/

-- Add birthday_lookback_days configuration to profiles
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'birthday_lookback_days'
  ) THEN
    ALTER TABLE profiles ADD COLUMN birthday_lookback_days integer DEFAULT 7;
    ALTER TABLE profiles ADD CONSTRAINT birthday_lookback_days_range CHECK (birthday_lookback_days >= 1 AND birthday_lookback_days <= 30);
  END IF;
END $$;

-- Create birthday_messages table
CREATE TABLE IF NOT EXISTS birthday_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  sent_at timestamptz NOT NULL DEFAULT now(),
  sent_year integer NOT NULL DEFAULT EXTRACT(YEAR FROM now()),
  notes text,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT unique_birthday_message_per_year UNIQUE (user_id, client_id, sent_year)
);

-- Create index for optimized queries
CREATE INDEX IF NOT EXISTS idx_birthday_messages_user_year 
  ON birthday_messages(user_id, sent_year);

CREATE INDEX IF NOT EXISTS idx_birthday_messages_client 
  ON birthday_messages(client_id);

-- Enable RLS
ALTER TABLE birthday_messages ENABLE ROW LEVEL SECURITY;

-- RLS Policies for birthday_messages
CREATE POLICY "Users can view own birthday messages"
  ON birthday_messages FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own birthday messages"
  ON birthday_messages FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own birthday messages"
  ON birthday_messages FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own birthday messages"
  ON birthday_messages FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create helper function to get clients with birthday message status
CREATE OR REPLACE FUNCTION get_clients_with_birthday_status(
  p_user_id uuid,
  p_lookback_days integer DEFAULT 7
)
RETURNS TABLE (
  id uuid,
  name text,
  phone text,
  email text,
  birthday_day integer,
  birthday_month integer,
  message_sent boolean,
  sent_at timestamptz,
  sent_notes text,
  days_until_birthday integer
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    c.id,
    c.name,
    c.phone,
    c.email,
    c.birthday_day,
    c.birthday_month,
    CASE WHEN bm.id IS NOT NULL THEN true ELSE false END as message_sent,
    bm.sent_at,
    bm.notes as sent_notes,
    -- Calculate days until birthday (negative if past)
    CASE
      WHEN MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::integer, c.birthday_month, c.birthday_day) >= CURRENT_DATE
      THEN (MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::integer, c.birthday_month, c.birthday_day) - CURRENT_DATE)
      ELSE (MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::integer + 1, c.birthday_month, c.birthday_day) - CURRENT_DATE)
    END as days_until_birthday
  FROM clients c
  LEFT JOIN birthday_messages bm ON (
    bm.client_id = c.id 
    AND bm.user_id = p_user_id 
    AND bm.sent_year = EXTRACT(YEAR FROM CURRENT_DATE)
  )
  WHERE 
    c.user_id = p_user_id
    AND c.birthday_day IS NOT NULL
    AND c.birthday_month IS NOT NULL
    AND (
      -- Include birthdays in lookback window (past X days)
      MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::integer, c.birthday_month, c.birthday_day) >= (CURRENT_DATE - p_lookback_days)
      OR
      -- Include upcoming birthdays (next 30 days)
      (
        CASE
          WHEN MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::integer, c.birthday_month, c.birthday_day) >= CURRENT_DATE
          THEN (MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::integer, c.birthday_month, c.birthday_day) - CURRENT_DATE)
          ELSE (MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::integer + 1, c.birthday_month, c.birthday_day) - CURRENT_DATE)
        END
      ) <= 30
    )
  ORDER BY days_until_birthday ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
