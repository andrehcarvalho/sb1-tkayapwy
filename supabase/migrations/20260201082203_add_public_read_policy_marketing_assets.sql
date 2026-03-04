/*
  # Add Public Read Access to Marketing Assets

  1. Changes
    - Add public read policy for active marketing assets
    - This allows the Benefits page (public, unauthenticated) to display marketing images

  2. Security
    - Only ACTIVE assets (is_active = true) are publicly readable
    - Write operations (INSERT, UPDATE, DELETE) remain restricted to authenticated users
    - Users can only modify their own assets

  3. Reasoning
    - The Benefits page at kllino.com is public and needs to display marketing images
    - Previous policy only allowed authenticated users to read their own assets
    - This caused the images not to appear for visitors
*/

-- Drop the existing restrictive read policy
DROP POLICY IF EXISTS "Users can read own marketing assets" ON marketing_assets;

-- Create new public read policy for active assets
CREATE POLICY "Public can read active marketing assets"
  ON marketing_assets
  FOR SELECT
  TO public
  USING (is_active = true);

-- Optionally: Also allow authenticated users to read their inactive assets
CREATE POLICY "Users can read own inactive marketing assets"
  ON marketing_assets
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id AND is_active = false);