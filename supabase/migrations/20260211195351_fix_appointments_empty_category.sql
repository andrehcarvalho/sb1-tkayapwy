/*
  # Fix Appointments with Empty Category

  1. Problem
    - Some appointments have empty category field in appointments table
    - But correct category exists in appointment_services table
    - This causes issues in follow-up matching logic
    - Example: Fraimo's appointment has category = '' in appointments but 'Cabelo' in appointment_services

  2. Changes
    - Update all appointments where category is empty or null
    - Copy category from first service in appointment_services
    - This ensures data consistency between both tables

  3. Impact
    - Fixes existing data inconsistencies
    - Allows follow-up logic to work correctly for all appointments
    - Ensures appointment_services is the source of truth for service data
*/

-- Update appointments with empty category by copying from appointment_services
UPDATE appointments a
SET category = (
  SELECT as2.category
  FROM appointment_services as2
  WHERE as2.appointment_id = a.id
  ORDER BY as2.position
  LIMIT 1
)
WHERE (a.category IS NULL OR a.category = '')
  AND EXISTS (
    SELECT 1
    FROM appointment_services as2
    WHERE as2.appointment_id = a.id
      AND as2.category IS NOT NULL
      AND as2.category != ''
  );
