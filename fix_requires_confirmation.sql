-- =====================================================
-- FIX: Ensure all public bookings require confirmation
-- =====================================================
--
-- Execute this SQL in your Supabase SQL Editor to:
-- 1. Check current state of appointments
-- 2. Fix appointments that should require confirmation
--
-- =====================================================

-- STEP 1: Check current state
SELECT
  COUNT(*) as total_appointments,
  SUM(CASE WHEN requires_confirmation = true THEN 1 ELSE 0 END) as with_confirmation_required,
  SUM(CASE WHEN requires_confirmation = false THEN 1 ELSE 0 END) as without_confirmation_required,
  SUM(CASE WHEN status = 'pendente' AND requires_confirmation = false THEN 1 ELSE 0 END) as pending_without_confirmation
FROM appointments
WHERE status = 'pendente';

-- STEP 2: Preview appointments that will be updated
SELECT
  id,
  client_name,
  date,
  start_time,
  professional_name,
  professional_id,
  status,
  requires_confirmation,
  payment_method,
  created_at
FROM appointments
WHERE status = 'pendente'
  AND requires_confirmation = false
  AND payment_method = 'A Pagar no Local'
ORDER BY created_at DESC
LIMIT 20;

-- STEP 3: Update all appointments that should require confirmation
-- These are public bookings (created via public booking flow)
-- We identify them by checking if they have status = 'pendente' but requires_confirmation = false
UPDATE appointments
SET requires_confirmation = true
WHERE status = 'pendente'
  AND requires_confirmation = false
  AND payment_method = 'A Pagar no Local';

-- STEP 4: Verify the fix
SELECT
  COUNT(*) as total_appointments,
  SUM(CASE WHEN requires_confirmation = true THEN 1 ELSE 0 END) as with_confirmation_required,
  SUM(CASE WHEN requires_confirmation = false THEN 1 ELSE 0 END) as without_confirmation_required,
  SUM(CASE WHEN status = 'pendente' AND requires_confirmation = false THEN 1 ELSE 0 END) as pending_without_confirmation
FROM appointments
WHERE status = 'pendente';
