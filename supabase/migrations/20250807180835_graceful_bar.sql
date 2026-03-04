/*
  # Add phone country fields to clients and appointments tables

  1. New Columns
    - `clients.phone_country` (text) - stores the country code for the client's phone number
    - `appointments.client_phone_country` (text) - stores the country code for the client's phone number in appointments

  2. Changes
    - Add phone_country column to clients table with default 'BR'
    - Add client_phone_country column to appointments table with default 'BR'
    - These fields will help normalize and format phone numbers correctly regardless of user's profile country
*/

-- Add phone_country column to clients table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'clients' AND column_name = 'phone_country'
  ) THEN
    ALTER TABLE clients ADD COLUMN phone_country text DEFAULT 'BR';
  END IF;
END $$;

-- Add client_phone_country column to appointments table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'appointments' AND column_name = 'client_phone_country'
  ) THEN
    ALTER TABLE appointments ADD COLUMN client_phone_country text DEFAULT 'BR';
  END IF;
END $$;