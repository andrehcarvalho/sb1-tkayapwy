/*
  # Add default fields to fixed_cost_types table

  1. New Columns
    - `default_value` (numeric, NOT NULL, DEFAULT 0) - Default cost value for monthly entries
    - `default_due_day` (integer, NOT NULL, DEFAULT 1) - Default due day of month (1-31)
    - `default_payment_method` (text, NULLABLE) - Default payment method

  2. Constraints
    - Check constraint for default_value >= 0
    - Check constraint for default_due_day between 1 and 31
    - Check constraint for valid payment methods

  3. Security
    - No RLS changes needed as existing policies cover new columns
*/

-- Add new columns to fixed_cost_types table
ALTER TABLE public.fixed_cost_types
ADD COLUMN IF NOT EXISTS default_value numeric DEFAULT 0 NOT NULL,
ADD COLUMN IF NOT EXISTS default_due_day integer DEFAULT 1 NOT NULL,
ADD COLUMN IF NOT EXISTS default_payment_method text;

-- Add check constraints
DO $$
BEGIN
  -- Check constraint for default_value
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'fixed_cost_types_default_value_check'
    AND table_name = 'fixed_cost_types'
  ) THEN
    ALTER TABLE public.fixed_cost_types
    ADD CONSTRAINT fixed_cost_types_default_value_check CHECK ((default_value >= (0)::numeric));
  END IF;

  -- Check constraint for default_due_day
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'fixed_cost_types_default_due_day_check'
    AND table_name = 'fixed_cost_types'
  ) THEN
    ALTER TABLE public.fixed_cost_types
    ADD CONSTRAINT fixed_cost_types_default_due_day_check CHECK ((default_due_day >= 1) AND (default_due_day <= 31));
  END IF;

  -- Check constraint for default_payment_method
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'fixed_cost_types_default_payment_method_check'
    AND table_name = 'fixed_cost_types'
  ) THEN
    ALTER TABLE public.fixed_cost_types
    ADD CONSTRAINT fixed_cost_types_default_payment_method_check CHECK (
      default_payment_method IS NULL OR 
      default_payment_method = ANY (ARRAY['Dinheiro'::text, 'PIX'::text, 'Cartão de Débito'::text, 'Cartão de Crédito'::text, 'Boleto'::text, 'Transferência'::text])
    );
  END IF;
END $$;