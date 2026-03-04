/*
  # Fix requires_confirmation default value
  
  Changes the default value of requires_confirmation column in appointments table
  from false to true. This ensures all public bookings require confirmation by default.
  
  ## Changes
  - ALTER TABLE appointments: Change requires_confirmation DEFAULT from false to true
  
  ## Impact
  - Only affects NEW appointments created after this migration
  - Existing appointments remain unchanged
  - Public bookings will now correctly require confirmation by default
*/

-- Change default value for requires_confirmation to true
ALTER TABLE appointments 
ALTER COLUMN requires_confirmation SET DEFAULT true;

-- Add comment to document the column purpose
COMMENT ON COLUMN appointments.requires_confirmation IS 
'Indicates if appointment requires manual confirmation. TRUE by default for public bookings, can be set to FALSE for internal appointments.';
