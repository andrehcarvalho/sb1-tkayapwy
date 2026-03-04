/*
  # Fix payment_status constraint
  
  1. Problem
    - Existing constraint may have different values
    - Need to drop old constraint and recreate with correct values
  
  2. Solution
    - Drop existing constraint if exists
    - Add new constraint with 'Pendente' and 'Pago'
    - Update any existing records to use correct values
*/

-- First, check what values exist and standardize them
UPDATE public.sales
SET payment_status = 'Pendente'
WHERE payment_status IS NULL OR payment_status IN ('pending', 'Pending', 'PENDING');

UPDATE public.sales
SET payment_status = 'Pago'
WHERE payment_status IN ('paid', 'Paid', 'PAID', 'completed', 'Completed');

-- Drop old constraint if it exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'sales_payment_status_check'
  ) THEN
    ALTER TABLE public.sales DROP CONSTRAINT sales_payment_status_check;
    RAISE NOTICE 'Dropped old payment_status constraint';
  END IF;
END $$;

-- Add new constraint with correct values
ALTER TABLE public.sales 
ADD CONSTRAINT sales_payment_status_check 
CHECK (payment_status IS NULL OR payment_status IN ('Pendente', 'Pago'));

-- Set default for the column
ALTER TABLE public.sales 
ALTER COLUMN payment_status SET DEFAULT 'Pendente';

RAISE NOTICE 'Payment status constraint fixed successfully';
