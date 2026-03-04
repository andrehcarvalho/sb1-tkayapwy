/*
  # Marketing Assets Management System
  
  1. New Tables
    - `marketing_assets`
      - `id` (uuid, primary key) - Unique identifier for each asset
      - `user_id` (uuid, foreign key) - User who owns this asset
      - `asset_key` (text, unique per user) - Key identifier (e.g., 'hero_desktop', 'feature_agenda')
      - `image_url` (text) - Public URL of the image in Supabase Storage
      - `storage_path` (text) - Storage bucket path for the image
      - `alt_text` (text) - Accessibility text for the image
      - `is_active` (boolean) - Whether this asset is currently active
      - `file_size` (bigint) - File size in bytes
      - `width` (integer) - Image width in pixels
      - `height` (integer) - Image height in pixels
      - `mime_type` (text) - Image MIME type (e.g., 'image/webp', 'image/jpeg')
      - `created_at` (timestamptz) - When the asset was uploaded
      - `updated_at` (timestamptz) - Last update timestamp
      
  2. Security
    - Enable RLS on `marketing_assets` table
    - Add policy for authenticated users to read their own assets
    - Add policy for authenticated users to insert their own assets
    - Add policy for authenticated users to update their own assets
    - Add policy for authenticated users to delete their own assets
    
  3. Indexes
    - Index on user_id for fast lookups
    - Index on asset_key for quick access
    - Unique constraint on (user_id, asset_key) to prevent duplicates
*/

-- Create marketing_assets table
CREATE TABLE IF NOT EXISTS marketing_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  asset_key text NOT NULL,
  image_url text NOT NULL,
  storage_path text NOT NULL,
  alt_text text DEFAULT '',
  is_active boolean DEFAULT true,
  file_size bigint DEFAULT 0,
  width integer DEFAULT 0,
  height integer DEFAULT 0,
  mime_type text DEFAULT 'image/jpeg',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  -- Ensure unique asset_key per user
  CONSTRAINT unique_user_asset_key UNIQUE (user_id, asset_key)
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_marketing_assets_user_id ON marketing_assets(user_id);
CREATE INDEX IF NOT EXISTS idx_marketing_assets_asset_key ON marketing_assets(asset_key);
CREATE INDEX IF NOT EXISTS idx_marketing_assets_is_active ON marketing_assets(is_active);

-- Enable Row Level Security
ALTER TABLE marketing_assets ENABLE ROW LEVEL SECURITY;

-- Policy: Users can read their own marketing assets
CREATE POLICY "Users can read own marketing assets"
  ON marketing_assets
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own marketing assets
CREATE POLICY "Users can insert own marketing assets"
  ON marketing_assets
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can update their own marketing assets
CREATE POLICY "Users can update own marketing assets"
  ON marketing_assets
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Policy: Users can delete their own marketing assets
CREATE POLICY "Users can delete own marketing assets"
  ON marketing_assets
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Function to automatically update updated_at timestamp
CREATE OR REPLACE FUNCTION update_marketing_assets_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to call the function before update
CREATE TRIGGER trigger_update_marketing_assets_updated_at
  BEFORE UPDATE ON marketing_assets
  FOR EACH ROW
  EXECUTE FUNCTION update_marketing_assets_updated_at();