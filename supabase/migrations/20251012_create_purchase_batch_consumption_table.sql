/*
  # Create purchase_batch_consumption table for FIFO audit trail

  1. New Table: purchase_batch_consumption
    - Tracks which purchase batches were consumed by each sale
    - Enables detailed audit trail of inventory movements
    - Links sales to specific purchase batches for cost tracking

  2. Columns
    - `id` (uuid, primary key) - Unique identifier
    - `user_id` (uuid, not null) - Owner of the business
    - `sale_id` (uuid, not null) - Reference to the sale
    - `sale_item_id` (uuid, not null) - Reference to the specific sale item
    - `product_id` (uuid, not null) - Reference to the product
    - `purchase_id` (uuid, not null) - Reference to the purchase batch
    - `quantity_consumed_base` (numeric, not null) - Quantity consumed from this batch (in base units)
    - `unit_cost` (numeric, not null) - Cost per base unit from this purchase batch
    - `created_at` (timestamptz) - When this consumption was recorded

  3. Security
    - Enable RLS
    - Users can only view/insert their own consumption records

  4. Indexes
    - Composite index on (sale_id, sale_item_id) for efficient sale lookups
    - Index on (purchase_id) for tracking purchase batch usage
    - Index on (product_id, created_at) for inventory reports

  5. Foreign Keys
    - All references have ON DELETE CASCADE to maintain referential integrity

  6. Notes
    - Created automatically by finalize_sale function
    - Provides detailed audit trail for COGS calculations
    - Enables reconciliation of inventory movements
*/

-- Create purchase_batch_consumption table
CREATE TABLE IF NOT EXISTS public.purchase_batch_consumption (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sale_id uuid NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
  sale_item_id uuid NOT NULL REFERENCES public.sale_items(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  purchase_id uuid NOT NULL REFERENCES public.product_purchases(id) ON DELETE CASCADE,
  quantity_consumed_base numeric NOT NULL CHECK (quantity_consumed_base > 0),
  unit_cost numeric NOT NULL CHECK (unit_cost >= 0),
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.purchase_batch_consumption ENABLE ROW LEVEL SECURITY;

-- Policy: Users can view their own consumption records
CREATE POLICY "Users can view own purchase consumption"
  ON public.purchase_batch_consumption FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Policy: System can insert consumption records (via RPC functions)
CREATE POLICY "Users can insert own purchase consumption"
  ON public.purchase_batch_consumption FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Create indexes for efficient queries

-- Index for looking up all batches consumed by a sale
CREATE INDEX IF NOT EXISTS idx_purchase_consumption_sale
ON public.purchase_batch_consumption (sale_id, sale_item_id);

-- Index for tracking which sales consumed from a purchase batch
CREATE INDEX IF NOT EXISTS idx_purchase_consumption_purchase
ON public.purchase_batch_consumption (purchase_id);

-- Index for product inventory reports
CREATE INDEX IF NOT EXISTS idx_purchase_consumption_product_date
ON public.purchase_batch_consumption (product_id, created_at DESC);

-- Index for user queries
CREATE INDEX IF NOT EXISTS idx_purchase_consumption_user
ON public.purchase_batch_consumption (user_id, created_at DESC);

-- Add helpful comments
COMMENT ON TABLE public.purchase_batch_consumption IS 'Tracks which purchase batches were consumed by each sale for FIFO cost tracking and audit trail';
COMMENT ON COLUMN public.purchase_batch_consumption.quantity_consumed_base IS 'Quantity consumed from the purchase batch in base units (g, ml, or un)';
COMMENT ON COLUMN public.purchase_batch_consumption.unit_cost IS 'Cost per base unit from the original purchase batch';

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';
