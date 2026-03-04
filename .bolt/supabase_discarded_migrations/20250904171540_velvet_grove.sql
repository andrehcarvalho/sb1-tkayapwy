@@ .. @@
 /*
   # Update RPC functions for new inventory system
 
   1. Functions Updated
     - `deduct_stock` - Updated to work with base units and return boolean
     - `log_stock_movement` - Updated to work with new inventory system
 
   2. Changes Made
     - Functions now work with `stock_quantity_base` instead of legacy `stock_quantity`
     - Added proper error handling and validation
     - Improved logging and debugging output
 */
 
-DROP FUNCTION IF EXISTS deduct_stock;
-DROP FUNCTION IF EXISTS log_stock_movement;
+-- Drop existing functions with their exact signatures
+DROP FUNCTION IF EXISTS deduct_stock(uuid, numeric, uuid);
+DROP FUNCTION IF EXISTS log_stock_movement(uuid, uuid, uuid, numeric, text);
 
 -- Updated deduct_stock function for new inventory system