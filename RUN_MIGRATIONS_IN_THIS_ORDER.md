# Database Migration Execution Order

Run these SQL migration files **in this exact order** in your Supabase SQL Editor:

## Step 1: Add quantity_remaining_base column
```
supabase/migrations/20251012_add_quantity_remaining_to_product_purchases.sql
```
This adds the FIFO tracking column to product_purchases and migrates existing data.

## Step 2: Add cost_price column to sale_items
```
supabase/migrations/20251012_add_cost_price_to_sale_items.sql
```
This adds the cost tracking field to sale items.

## Step 3: Create purchase_batch_consumption table
```
supabase/migrations/20251012_create_purchase_batch_consumption_table.sql
```
This creates the audit trail table for tracking which batches were consumed.

## Step 4: Create calculate_fifo_cost function
```
supabase/migrations/20251012_create_calculate_fifo_cost_function.sql
```
This creates the RPC function for FIFO cost calculations.

## Step 5: Update finalize_sale function
```
supabase/migrations/20251012_update_finalize_sale_with_fifo.sql
```
This replaces the finalize_sale function with the FIFO-aware version.

## Step 6: Update add_product_purchase function
```
supabase/migrations/20251012_update_add_product_purchase_function.sql
```
This updates the purchase registration to initialize quantity_remaining_base.

**Note:** This migration includes a `DROP FUNCTION` statement to handle the return type change. If you previously encountered an error at this step, the migration has been fixed and you can now run it successfully.

---

## Verification Queries

After running all migrations, verify the changes:

### Check product_purchases table structure:
```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'product_purchases'
ORDER BY ordinal_position;
```

### Check sale_items table structure:
```sql
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'sale_items'
ORDER BY ordinal_position;
```

### Check purchase_batch_consumption table exists:
```sql
SELECT * FROM information_schema.tables
WHERE table_name = 'purchase_batch_consumption';
```

### Check functions exist:
```sql
SELECT routine_name, routine_type
FROM information_schema.routines
WHERE routine_name IN ('calculate_fifo_cost', 'finalize_sale', 'add_product_purchase')
AND routine_schema = 'public';
```

### Verify existing purchases have quantity_remaining_base set:
```sql
SELECT
  id,
  product_id,
  quantity_purchased_base,
  quantity_remaining_base,
  CASE
    WHEN quantity_remaining_base IS NULL THEN 'ERROR: NULL'
    WHEN quantity_remaining_base = quantity_purchased_base THEN 'OK'
    ELSE 'CHECK: Different values'
  END as status
FROM product_purchases
LIMIT 10;
```

---

## Rollback (if needed)

If you need to rollback these changes:

```sql
-- Drop new table
DROP TABLE IF EXISTS public.purchase_batch_consumption CASCADE;

-- Remove new columns
ALTER TABLE public.sale_items DROP COLUMN IF EXISTS cost_price;
ALTER TABLE public.product_purchases DROP COLUMN IF EXISTS quantity_remaining_base;

-- You would need to restore the old versions of the functions from backups
```

**Note:** It's recommended to backup your database before running these migrations.
