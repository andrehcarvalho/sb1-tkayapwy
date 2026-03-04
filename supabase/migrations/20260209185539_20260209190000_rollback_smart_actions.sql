/*
  # Rollback Smart Actions Feature

  ## Changes
  - Drop all smart actions tables
  - Drop all smart actions functions
  - Clean removal of the feature
*/

-- Drop functions first
DROP FUNCTION IF EXISTS generate_empty_slots_actions_for_day(uuid, date, text);
DROP FUNCTION IF EXISTS get_client_suggestions_for_slot(uuid, uuid, timestamptz, integer);
DROP FUNCTION IF EXISTS mark_action_completed(uuid);
DROP FUNCTION IF EXISTS mark_action_dismissed(uuid);
DROP FUNCTION IF EXISTS record_action_interaction(uuid, text, jsonb);
DROP FUNCTION IF EXISTS cleanup_expired_actions();

-- Drop tables
DROP TABLE IF EXISTS smart_action_interactions CASCADE;
DROP TABLE IF EXISTS smart_actions CASCADE;
