/*
  # Add due date support to product purchases

  1. New Columns
    - `due_date` (date, nullable) - When the purchase payment is due
  
  2. Indexes
    - Composite index on (user_id, payment_status, due_date) for efficient filtering
    - Partial index on (user_id, due_date) for pending purchases optimization
  
  3. Notes
    - due_date is nullable to support purchases without specific due dates
    - Existing data will have due_date as NULL
    - No changes to total_value or existing functionality
*/

-- Add due_date column to product_purchases table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'product_purchases' AND column_name = 'due_date'
  ) THEN
    ALTER TABLE public.product_purchases ADD COLUMN due_date date;
  END IF;
END $$;

-- Create composite index for efficient filtering by user, status, and due date
CREATE INDEX IF NOT EXISTS idx_product_purchases_user_status_due_date 
ON public.product_purchases (user_id, payment_status, due_date);

-- Create partial index for pending purchases optimization
CREATE INDEX IF NOT EXISTS idx_product_purchases_pending_due_date 
ON public.product_purchases (user_id, due_date) 
WHERE payment_status = 'Pendente';