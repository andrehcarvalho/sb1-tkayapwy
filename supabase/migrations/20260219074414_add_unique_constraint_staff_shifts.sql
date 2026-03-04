/*
  # Add unique constraint to prevent duplicate staff shifts
  
  1. Changes
    - Add UNIQUE constraint on staff_shifts(user_id, staff_id, weekday)
    - Prevents multiple shifts for the same professional on the same weekday
    
  2. Notes
    - This migration should only be run AFTER manually cleaning up duplicate shifts
    - Each professional can only have ONE shift per weekday
    - For lunch breaks, professionals should use time-off blocks instead
    - The constraint provides database-level protection against duplicates
*/

-- Add unique constraint to prevent duplicate shifts per professional per weekday
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'staff_shifts_user_staff_weekday_unique'
  ) THEN
    ALTER TABLE staff_shifts
    ADD CONSTRAINT staff_shifts_user_staff_weekday_unique 
    UNIQUE (user_id, staff_id, weekday);
  END IF;
END $$;
