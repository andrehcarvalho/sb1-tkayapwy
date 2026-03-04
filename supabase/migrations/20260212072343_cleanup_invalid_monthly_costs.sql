/*
  # Cleanup Invalid Monthly Fixed Costs

  1. Problem Description
    - Monthly fixed costs were incorrectly generated for months/years before the cost type was created
    - Monthly fixed costs were incorrectly generated for years different from the creation year
    - This cleanup removes all entries that were created for:
      a) Months before the cost type creation month (in the same year)
      b) Years different from the cost type creation year

  2. Changes
    - Delete all monthly_fixed_costs entries where:
      - The entry year is different from the cost type creation year, OR
      - The entry is for a month before the cost type was created (in the same year)

  3. Safety
    - This operation only affects entries that violate the business rule
    - Entries that match the correct logic (same year, month >= creation month) are preserved
*/

-- Delete monthly fixed costs that were created for the wrong year or wrong month
DELETE FROM monthly_fixed_costs mfc
USING fixed_cost_types fct
WHERE mfc.fixed_cost_type_id = fct.id
  AND (
    -- Case 1: Entry is for a different year than the cost type creation year
    mfc.year != EXTRACT(YEAR FROM fct.created_at)
    OR
    -- Case 2: Entry is for a month before the cost type was created (in the same year)
    (
      mfc.year = EXTRACT(YEAR FROM fct.created_at)
      AND mfc.month < EXTRACT(MONTH FROM fct.created_at)
    )
  );