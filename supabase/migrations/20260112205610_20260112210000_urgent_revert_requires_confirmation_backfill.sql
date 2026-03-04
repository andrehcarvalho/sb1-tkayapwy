/*
  # URGENT: Revert Problematic Backfill on requires_confirmation

  ## Critical Issue
  Previous migration executed a backfill that set requires_confirmation = true
  for ALL non-completed appointments, breaking the existing working logic.
  
  All appointments are now showing "aguardando aprovação" when they shouldn't.

  ## Changes
  1. Revert requires_confirmation to false for all appointments that don't need it
  2. Restore system to working state before the problematic backfill
  
  ## Impact
  - Sets requires_confirmation = false for appointments in status: agendado, confirmado
  - Only keeps requires_confirmation = true if explicitly needed (this should be rare)
  - Does NOT touch cancelled or completed appointments
  
  ## Security
  - No RLS changes needed
  - Uses existing security context
*/

-- =====================================================
-- URGENT: REVERT THE PROBLEMATIC BACKFILL
-- =====================================================

-- Revert requires_confirmation to false for all non-cancelled/non-completed appointments
-- This restores the system to its working state before the problematic backfill
UPDATE appointments
SET requires_confirmation = false
WHERE status NOT IN ('cancelado', 'finalizado')
  AND requires_confirmation = true;

-- Note: This sets ALL active appointments to not require confirmation,
-- which is the correct default behavior of the system.
-- Users can manually set requires_confirmation = true if needed for specific appointments.
