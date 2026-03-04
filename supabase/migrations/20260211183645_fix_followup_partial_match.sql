/*
  # Fix Follow-up Rules Service Name Matching

  ## Changes
  - Update `get_clients_needing_followup` function to use partial matching (ILIKE)
  - Normalize service names with TRIM() to handle extra spaces
  - Allow rules like "Coloração" to match services like "Aplicação Coloração", "Retoque Coloração", etc.
  
  ## Examples
  - Rule "Coloração" (30 dias) → matches "Aplicação Coloração", "Retoque Coloração"
  - Rule "Corte" → matches "Corte Masculino", "Corte Feminino"
  - Rule "Progressiva" → matches "Progressiva ", "Progressiva Inteligente"
  
  ## Notes
  - Uses case-insensitive matching (ILIKE)
  - Maintains priority: specific service rules > category-only rules
  - Prevents spam by excluding clients contacted in last 7 days
*/

-- Drop existing function
DROP FUNCTION IF EXISTS get_clients_needing_followup(uuid);

-- Recreate function with partial matching
CREATE OR REPLACE FUNCTION get_clients_needing_followup(p_user_id uuid)
RETURNS TABLE (
  client_id uuid,
  client_name text,
  client_phone text,
  client_phone_country text,
  last_service_name text,
  last_service_category text,
  last_appointment_date date,
  days_since_service integer,
  followup_rule_id uuid,
  followup_days_configured integer,
  last_appointment_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH active_rules AS (
    -- Get all active followup rules for this user
    SELECT 
      sfr.id as rule_id,
      sfr.category,
      sfr.service_name,
      sfr.followup_days
    FROM service_followup_rules sfr
    WHERE sfr.user_id = p_user_id
      AND sfr.is_active = true
  ),
  last_appointments AS (
    -- Get the most recent appointment for each client
    SELECT DISTINCT ON (a.client_id)
      a.id as appointment_id,
      a.client_id,
      a.date as appointment_date,
      a.category,
      TRIM(COALESCE(
        (SELECT as2.service_name 
         FROM appointment_services as2 
         WHERE as2.appointment_id = a.id 
         ORDER BY as2.position 
         LIMIT 1),
        a.client_name
      )) as service_name
    FROM appointments a
    WHERE a.user_id = p_user_id
      AND a.client_id IS NOT NULL
      AND a.status IN ('finalizado', 'confirmado')
      AND a.date < CURRENT_DATE
    ORDER BY a.client_id, a.date DESC, a.start_time DESC
  ),
  matched_rules AS (
    -- Match appointments with rules using partial matching
    SELECT 
      la.client_id,
      la.appointment_id,
      la.appointment_date,
      la.category,
      la.service_name,
      ar.rule_id,
      ar.followup_days,
      CURRENT_DATE - la.appointment_date as days_since,
      -- Prioritize specific service rules over category rules
      CASE 
        WHEN ar.service_name IS NOT NULL THEN 1
        ELSE 2
      END as priority
    FROM last_appointments la
    JOIN active_rules ar ON (
      ar.category = la.category AND
      (
        ar.service_name IS NULL OR 
        la.service_name ILIKE '%' || TRIM(ar.service_name) || '%'
      )
    )
    WHERE CURRENT_DATE - la.appointment_date >= ar.followup_days
  ),
  prioritized_matches AS (
    -- Keep only highest priority match per client
    SELECT DISTINCT ON (client_id)
      client_id,
      appointment_id,
      appointment_date,
      category,
      service_name,
      rule_id,
      followup_days,
      days_since
    FROM matched_rules
    ORDER BY client_id, priority ASC, days_since DESC
  ),
  recent_followups AS (
    -- Check for recent follow-ups to avoid spam
    SELECT DISTINCT sah.metadata->>'client_id' as client_id
    FROM smart_actions_history sah
    WHERE sah.user_id = p_user_id
      AND sah.action_type = 'service_followup'
      AND sah.completed_at > CURRENT_TIMESTAMP - INTERVAL '7 days'
  )
  -- Final result
  SELECT 
    pm.client_id,
    c.name as client_name,
    c.phone as client_phone,
    COALESCE(c.phone_country, 'BR') as client_phone_country,
    pm.service_name as last_service_name,
    pm.category as last_service_category,
    pm.appointment_date as last_appointment_date,
    pm.days_since as days_since_service,
    pm.rule_id as followup_rule_id,
    pm.followup_days as followup_days_configured,
    pm.appointment_id as last_appointment_id
  FROM prioritized_matches pm
  JOIN clients c ON c.id = pm.client_id
  LEFT JOIN recent_followups rf ON rf.client_id::uuid = pm.client_id
  WHERE rf.client_id IS NULL  -- Exclude clients contacted in last 7 days
  ORDER BY pm.days_since DESC, c.name;
END;
$$;
