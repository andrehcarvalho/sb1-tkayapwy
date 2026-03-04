/*
  # Add payment information to sales table (Updated Version)
  
  1. Purpose
    - Add payment_method column to track how the sale was paid
    - Add payment_status column to track if payment is pending or completed
    - Add customer_name and customer_phone for walk-in sales
  
  2. New Columns
    - payment_method: Method used for payment (dropdown values)
    - payment_status: Payment status (Pendente, Pago) - nullable to avoid constraint issues
    - customer_name: Customer name for walk-in sales
    - customer_phone: Customer phone for walk-in sales
  
  3. Constraints
    - payment_method must be one of valid values
    - NO constraint on payment_status initially (will be added in next migration)
*/

-- Add payment_method column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales' AND column_name = 'payment_method'
  ) THEN
    ALTER TABLE public.sales ADD COLUMN payment_method text;
    
    -- Add check constraint for valid payment methods
    ALTER TABLE public.sales 
    ADD CONSTRAINT sales_payment_method_check 
    CHECK (payment_method IS NULL OR payment_method IN (
      'Dinheiro', 
      'PIX', 
      'Cartão de Débito', 
      'Cartão de Crédito', 
      'Transferência Bancária', 
      'Outro'
    ));
    
    COMMENT ON COLUMN public.sales.payment_method IS 'Payment method used for this sale';
    
    RAISE NOTICE 'Added payment_method column to sales';
  END IF;
END $$;

-- Add payment_status column if it doesn't exist (NO constraint yet)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales' AND column_name = 'payment_status'
  ) THEN
    ALTER TABLE public.sales ADD COLUMN payment_status text DEFAULT 'Pendente';
    
    COMMENT ON COLUMN public.sales.payment_status IS 'Payment status: Pendente or Pago';
    
    RAISE NOTICE 'Added payment_status column to sales (constraint will be added separately)';
  END IF;
END $$;

-- Add customer_name column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales' AND column_name = 'customer_name'
  ) THEN
    ALTER TABLE public.sales ADD COLUMN customer_name text;
    
    COMMENT ON COLUMN public.sales.customer_name IS 'Customer name for walk-in sales';
    
    RAISE NOTICE 'Added customer_name column to sales';
  END IF;
END $$;

-- Add customer_phone column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales' AND column_name = 'customer_phone'
  ) THEN
    ALTER TABLE public.sales ADD COLUMN customer_phone text;
    
    COMMENT ON COLUMN public.sales.customer_phone IS 'Customer phone for walk-in sales';
    
    RAISE NOTICE 'Added customer_phone column to sales';
  END IF;
END $$;

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS sales_payment_method_idx ON public.sales(payment_method) 
  WHERE payment_method IS NOT NULL;

CREATE INDEX IF NOT EXISTS sales_payment_status_idx ON public.sales(payment_status)
  WHERE payment_status IS NOT NULL;

CREATE INDEX IF NOT EXISTS sales_customer_name_idx ON public.sales(customer_name) 
  WHERE customer_name IS NOT NULL;

-- Set default payment_status for existing finalized sales
UPDATE public.sales
SET payment_status = 'Pendente'
WHERE status = 'finalized' AND payment_status IS NULL;

-- Notify completion
DO $$
BEGIN
  RAISE NOTICE 'Payment information columns added to sales table successfully';
  RAISE NOTICE 'Run next migration to add payment_status constraint';
END $$;
