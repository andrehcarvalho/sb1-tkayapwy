/*
  # Add requires_confirmation column to appointments table

  1. New Columns
    - `requires_confirmation` (boolean, default false)
      - Flag to indicate if appointment needs manual approval
      - Used for public bookings that require salon owner confirmation

  2. Purpose
    - Distinguish between internal appointments (auto-approved) and public bookings
    - Allow salon owners to review and approve public appointments before confirmation
    - Maintain existing status workflow while adding approval layer
*/

-- Add requires_confirmation column to appointments table
ALTER TABLE appointments 
ADD COLUMN IF NOT EXISTS requires_confirmation boolean NOT NULL DEFAULT false;

-- Add index for performance when filtering by requires_confirmation
CREATE INDEX IF NOT EXISTS appointments_requires_confirmation_idx 
ON appointments (user_id, requires_confirmation) 
WHERE requires_confirmation = true;