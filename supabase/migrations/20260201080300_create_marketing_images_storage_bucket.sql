/*
  # Create Storage Bucket for Marketing Images
  
  1. Storage Bucket
    - Create `marketing-images` bucket
    - Set as public for easy access
    - Configure file size limits
    
  2. Security Policies
    - Allow authenticated users to upload images
    - Allow authenticated users to update their own images
    - Allow authenticated users to delete their own images
    - Allow public read access to all images
*/

-- Create the marketing-images bucket if it doesn't exist
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'marketing-images',
  'marketing-images',
  true,
  10485760, -- 10MB limit
  ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

-- Policy: Allow authenticated users to upload images
CREATE POLICY "Authenticated users can upload marketing images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'marketing-images'
  );

-- Policy: Allow authenticated users to update their own images
CREATE POLICY "Users can update own marketing images"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'marketing-images' AND
    owner = auth.uid()
  )
  WITH CHECK (
    bucket_id = 'marketing-images' AND
    owner = auth.uid()
  );

-- Policy: Allow authenticated users to delete their own images
CREATE POLICY "Users can delete own marketing images"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'marketing-images' AND
    owner = auth.uid()
  );

-- Policy: Allow public read access to all images
CREATE POLICY "Public read access to marketing images"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'marketing-images');