# FIFO Inventory Implementation Guide

## Overview

This implementation adds FIFO (First In, First Out) inventory cost tracking for resale products. The system now tracks the actual cost of goods sold by consuming inventory from the oldest purchase batches first, enabling accurate profit margin calculations.

## What Was Implemented

### 1. Database Schema Changes

Five new migration files were created in `supabase/migrations/`:

#### Migration 1: `20251012_add_quantity_remaining_to_product_purchases.sql`
- Adds `quantity_remaining_base` column to `product_purchases` table
- Tracks remaining inventory from each purchase batch
- Includes check constraints to ensure data integrity
- Creates indexes for efficient FIFO queries

#### Migration 2: `20251012_add_cost_price_to_sale_items.sql`
- Adds `cost_price` column to `sale_items` table
- Stores FIFO-calculated cost per unit (separate from selling price)
- Used for profit margin calculations

#### Migration 3: `20251012_create_purchase_batch_consumption_table.sql`
- Creates new `purchase_batch_consumption` table
- Provides detailed audit trail of which purchase batches were consumed by each sale
- Includes RLS policies and indexes

#### Migration 4: `20251012_create_calculate_fifo_cost_function.sql`
- New RPC function: `calculate_fifo_cost(user_id, product_id, quantity_needed_base)`
- Calculates weighted average cost using FIFO logic
- Returns cost per unit and detailed batch consumption breakdown
- Does not modify data (read-only calculation)

#### Migration 5: `20251012_update_finalize_sale_with_fifo.sql`
- Completely rewrites `finalize_sale` RPC function
- Differentiates between 'resale' and 'internal' product types
- For resale products:
  - Calculates FIFO cost
  - Deducts from purchase batches in chronological order
  - Stores cost_price in sale_items
  - Logs consumption in purchase_batch_consumption table
- For internal products:
  - Maintains existing behavior (deduct from stock_quantity_base only)

#### Migration 6: `20251012_update_add_product_purchase_function.sql`
- Updates `add_product_purchase` RPC function
- Initializes `quantity_remaining_base` = `quantity_purchased_base` for new purchases
- Ensures FIFO logic works correctly from the start

### 2. Frontend Changes

#### TypeScript Interface Update
- Updated `SaleItem` interface in `SaleEditor.tsx`
- Added `cost_price?: number` field to track FIFO-calculated costs

#### Error Handling Enhancement
- Added specific error messages for FIFO-related failures
- Detects insufficient purchase inventory
- Detects FIFO cost calculation errors
- Provides user-friendly Portuguese error messages

## How It Works

### When a Purchase is Registered:
1. `add_product_purchase` function is called
2. New purchase record is created with:
   - `quantity_purchased_base`: Total quantity in base units
   - `quantity_remaining_base`: Initially equal to quantity_purchased_base
   - `unit_cost`: Cost per purchased unit
3. Product's `stock_quantity_base` is increased

### When a Sale is Finalized:
1. For each resale product in the sale:
   - `calculate_fifo_cost` is called to determine the weighted average cost
   - Purchase batches are fetched ordered by `purchase_date ASC` (oldest first)
   - Quantity is consumed from oldest batches first
   - Cost per unit is calculated as weighted average across consumed batches

2. Stock deduction:
   - For each batch consumed:
     - `quantity_remaining_base` is decreased
     - Consumption is logged in `purchase_batch_consumption` table
   - Product's `stock_quantity_base` is recalculated from sum of remaining purchases

3. Cost tracking:
   - `cost_price` is stored in `sale_items` for each item
   - This enables profit calculation: `profit = (unit_price - cost_price) * quantity`

## Manual Database Steps Required

You need to run these migrations in order in your Supabase SQL editor:

1. **First:** `20251012_add_quantity_remaining_to_product_purchases.sql`
   - This adds the column and migrates existing data
   - **Important:** Existing purchases will have `quantity_remaining_base` set equal to `quantity_purchased_base`, assuming all inventory is still available

2. **Second:** `20251012_add_cost_price_to_sale_items.sql`
   - Adds the cost tracking column to sale items

3. **Third:** `20251012_create_purchase_batch_consumption_table.sql`
   - Creates the audit trail table

4. **Fourth:** `20251012_create_calculate_fifo_cost_function.sql`
   - Creates the cost calculation function

5. **Fifth:** `20251012_update_finalize_sale_with_fifo.sql`
   - Updates the main finalization function

6. **Sixth:** `20251012_update_add_product_purchase_function.sql`
   - Updates the purchase registration function

## Key Features

### 1. FIFO Cost Tracking
- Automatically calculates true cost of goods sold
- Weighted average across multiple purchase batches
- Chronological consumption (oldest first)

### 2. Stock Deduction
- Decreases `quantity_remaining_base` from purchase batches
- Maintains accurate inventory levels
- Prevents selling more than available in purchases

### 3. Audit Trail
- `purchase_batch_consumption` table logs every deduction
- Links sales to specific purchase batches
- Enables reconciliation and reporting

### 4. Profit Visibility
- Each sale item has both `unit_price` (selling price) and `cost_price` (FIFO cost)
- Enables accurate profit margin calculations
- Future reports can show:
  - Gross profit per sale
  - Profit margins by product
  - Cost of goods sold (COGS) reporting

### 5. Type-Specific Handling
- **Resale products:** FIFO inventory from purchase batches
- **Internal products:** Simple stock deduction (no purchase tracking)

## Important Notes

### Data Integrity
- Existing sales are not affected (they won't have cost_price, which is acceptable)
- New sales from this point forward will have FIFO cost tracking
- Existing purchases are initialized with full remaining quantity

### Validation
- System validates sufficient purchase inventory before finalizing
- Clear error messages guide users when inventory is insufficient
- Prevents negative inventory

### User Interface
- Comanda (sales receipt) shows only selling prices to customers
- Cost prices are internal for business intelligence
- Error messages are in Portuguese and user-friendly

### Performance
- Indexes created for efficient FIFO queries
- Composite index on (product_id, purchase_date, quantity_remaining_base)
- Optimized for common query patterns

## Testing Recommendations

After running the migrations, test the following scenarios:

1. **Create a new purchase:**
   - Verify `quantity_remaining_base` is set correctly
   - Check `stock_quantity_base` increases

2. **Finalize a sale with resale product:**
   - Verify `cost_price` is calculated and stored
   - Check `quantity_remaining_base` decreases from oldest purchases first
   - Verify `purchase_batch_consumption` records are created
   - Confirm product `stock_quantity_base` is updated

3. **Try to sell more than available in purchases:**
   - Should show error: "Estoque insuficiente de compras"
   - Sale should not be finalized

4. **Finalize sale with internal product:**
   - Should work as before (no FIFO tracking)
   - Stock deducted from `stock_quantity_base` only

5. **Multiple purchases at different costs:**
   - Create 2+ purchases with different unit costs
   - Sell quantity that spans multiple batches
   - Verify weighted average cost is calculated correctly

## Future Enhancements

Consider adding:
- Inventory valuation reports (remaining inventory × FIFO cost)
- Profit margin reports by product/period
- Purchase batch expiration tracking
- Low stock alerts based on purchase batches
- FIFO cost trends over time

## Conclusion

The FIFO implementation is complete and ready for testing. All code builds successfully without errors. The system now provides accurate cost tracking for resale products while maintaining simplicity for the user-facing sales interface.
