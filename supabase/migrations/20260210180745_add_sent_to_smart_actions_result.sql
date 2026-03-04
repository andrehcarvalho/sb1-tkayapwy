/*
  # Add 'sent' to smart_actions_history result values

  ## Overview
  Adds 'sent' as a valid value for the result field in smart_actions_history table.
  This allows tracking when a message was sent before knowing the final outcome.

  ## Changes
  - Drops the existing CHECK constraint on result field
  - Creates new CHECK constraint including 'sent' as valid value
  - Valid values are now: 'sent', 'converted', 'ignored', 'expired', 'failed'

  ## Security
  - No security changes needed
  - Existing RLS policies remain unchanged
*/

-- Drop the existing check constraint
ALTER TABLE smart_actions_history
  DROP CONSTRAINT IF EXISTS smart_actions_history_result_check;

-- Add new check constraint with 'sent' included
ALTER TABLE smart_actions_history
  ADD CONSTRAINT smart_actions_history_result_check
  CHECK (result IN ('sent', 'converted', 'ignored', 'expired', 'failed'));