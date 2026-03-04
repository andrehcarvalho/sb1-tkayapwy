/*
  # Remove subcategory columns from services and appointments tables

  1. Changes
    - Remove `subcategory` column from `services` table
    - Remove `subcategory` column from `appointments` table

  2. Impact
    - Simplifies service categorization to use only main category
    - Service names will be used for detailed identification instead of subcategory
    - No data loss as service names contain the specific service information

  3. Notes
    - This migration is safe as subcategory was optional in most cases
    - Display logic will fall back to category or service name
*/

-- Remove subcategory column from services table
ALTER TABLE public.services
DROP COLUMN IF EXISTS subcategory;

-- Remove subcategory column from appointments table
ALTER TABLE public.appointments
DROP COLUMN IF EXISTS subcategory;