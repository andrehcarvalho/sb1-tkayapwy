/*
  # Add Variable Pricing Support

  1. New Columns
    - `services.preco_variavel` (boolean) - Indicates if service has variable pricing
    - `appointments.service_revenue_price` (numeric) - Manual price when service has variable pricing

  2. Changes
    - Add preco_variavel column to services table with default false
    - Add service_revenue_price column to appointments table (nullable)

  3. Notes
    - When preco_variavel = true, price is set manually during appointment creation
    - When preco_variavel = false, uses the fixed price from services.price
    - Commission calculation uses the actual revenue price (fixed or manual)
*/

-- Add variable pricing flag to services
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'services' AND column_name = 'preco_variavel'
  ) THEN
    ALTER TABLE services ADD COLUMN preco_variavel BOOLEAN DEFAULT FALSE;
  END IF;
END $$;

-- Add manual service price to appointments
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'appointments' AND column_name = 'service_revenue_price'
  ) THEN
    ALTER TABLE appointments ADD COLUMN service_revenue_price NUMERIC;
  END IF;
END $$;