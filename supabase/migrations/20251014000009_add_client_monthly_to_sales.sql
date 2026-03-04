/*
  # Add client support and monthly payment option to sales
  
  1. Purpose
    - Ensure client_id column exists in sales table
    - Add support for monthly payment tracking (mensalista)
    - Update payment methods to include "Mensalista (a receber)"
  
  2. Changes
    - Add/verify client_id column with foreign key to clients table
    - Update payment_method constraint to include "Mensalista (a receber)"
    - Add index for client_id lookups
*/

-- Ensure client_id column exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales' AND column_name = 'client_id'
  ) THEN
    ALTER TABLE public.sales ADD COLUMN client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL;
    RAISE NOTICE 'Added client_id column to sales';
  END IF;
END $$;

-- Drop existing payment_method constraint if it exists
ALTER TABLE public.sales DROP CONSTRAINT IF EXISTS sales_payment_method_check;

-- Add updated payment_method constraint with "Mensalista (a receber)"
ALTER TABLE public.sales 
ADD CONSTRAINT sales_payment_method_check 
CHECK (payment_method IS NULL OR payment_method IN (
  'Dinheiro', 
  'PIX', 
  'Cartão de Débito', 
  'Cartão de Crédito', 
  'Transferência Bancária', 
  'Mensalista (a receber)',
  'Outro'
));

-- Create index for client_id if it doesn't exist
CREATE INDEX IF NOT EXISTS sales_client_id_idx ON public.sales(client_id) 
  WHERE client_id IS NOT NULL;

-- Add comment
COMMENT ON COLUMN public.sales.client_id IS 'Reference to client for monthly billing and customer tracking';

-- Update payment_method comment
COMMENT ON COLUMN public.sales.payment_method IS 'Payment method: Dinheiro, PIX, Cartão de Débito, Cartão de Crédito, Transferência Bancária, Mensalista (a receber), or Outro';

DO $$
BEGIN
  RAISE NOTICE 'Client support and monthly payment option added to sales table successfully';
END $$;
