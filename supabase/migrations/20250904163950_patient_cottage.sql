/*
  # Backfill Product Inventory Data

  1. Migration Strategy
    - Convert existing `unit_of_measure` to appropriate `base_unit`
    - Convert existing `stock_quantity` to `stock_quantity_base` using conversion rules
    - Set reasonable defaults for display units where applicable

  2. Conversion Rules
    - g, kg → base_unit: 'g' (kg values multiplied by 1000)
    - ml, l → base_unit: 'ml' (l values multiplied by 1000)
    - un → base_unit: 'un' (direct copy)
    - cx, pct, fr → base_unit: 'un' (treat as countable units)

  3. Display Unit Mapping
    - Set common display units for known package types
    - Leave unit_size_in_base null for manual configuration later
*/

-- Backfill base_unit based on existing unit_of_measure
UPDATE products 
SET base_unit = CASE 
  WHEN unit_of_measure IN ('g', 'kg') THEN 'g'
  WHEN unit_of_measure IN ('ml', 'l') THEN 'ml'
  WHEN unit_of_measure = 'un' THEN 'un'
  -- Package-like units default to 'un' (countable)
  WHEN unit_of_measure IN ('cx', 'pct', 'fr') THEN 'un'
  -- Default fallback for any unknown units
  ELSE 'un'
END
WHERE base_unit = 'un'; -- Only update records that still have the default value

-- Backfill stock_quantity_base with conversions
UPDATE products 
SET stock_quantity_base = CASE 
  -- Convert kg to g (multiply by 1000)
  WHEN unit_of_measure = 'kg' THEN COALESCE(stock_quantity, 0) * 1000
  -- Convert l to ml (multiply by 1000)
  WHEN unit_of_measure = 'l' THEN COALESCE(stock_quantity, 0) * 1000
  -- Direct copy for g, ml, un, and package units
  ELSE COALESCE(stock_quantity, 0)
END
WHERE stock_quantity_base = 0; -- Only update records that still have the default value

-- Set common display unit labels for package types
UPDATE products 
SET 
  display_unit_label = CASE 
    WHEN unit_of_measure = 'cx' THEN 'caixa'
    WHEN unit_of_measure = 'pct' THEN 'pacote'
    WHEN unit_of_measure = 'fr' THEN 'frasco'
    ELSE NULL
  END
WHERE unit_of_measure IN ('cx', 'pct', 'fr') AND display_unit_label IS NULL;

-- For bottles/containers, try to infer from product names (basic heuristics)
UPDATE products 
SET 
  display_unit_label = 'frasco',
  base_unit = 'ml'
WHERE 
  (LOWER(name) LIKE '%shampoo%' OR 
   LOWER(name) LIKE '%condicionador%' OR 
   LOWER(name) LIKE '%creme%' OR
   LOWER(name) LIKE '%óleo%' OR
   LOWER(name) LIKE '%loção%')
  AND display_unit_label IS NULL
  AND base_unit = 'un';

-- Update products that were converted from kg/l to have reasonable display units
UPDATE products 
SET 
  display_unit_label = CASE 
    WHEN unit_of_measure = 'kg' THEN 'pacote'
    WHEN unit_of_measure = 'l' THEN 'frasco'
    ELSE NULL
  END,
  unit_size_in_base = CASE 
    WHEN unit_of_measure = 'kg' THEN 1000 -- 1 pacote = 1000g
    WHEN unit_of_measure = 'l' THEN 1000  -- 1 frasco = 1000ml
    ELSE NULL
  END
WHERE 
  unit_of_measure IN ('kg', 'l') 
  AND display_unit_label IS NULL;

-- Log migration completion
DO $$
BEGIN
  RAISE NOTICE 'Product inventory data migration completed successfully';
  RAISE NOTICE 'Products updated: %', (SELECT COUNT(*) FROM products WHERE base_unit IS NOT NULL);
  RAISE NOTICE 'Products with display units: %', (SELECT COUNT(*) FROM products WHERE display_unit_label IS NOT NULL);
END $$;