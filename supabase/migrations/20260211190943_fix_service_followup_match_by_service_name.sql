/*
  # Fix Service Follow-up to Match by Service Name When Category is Empty

  1. Problem
    - Appointments often have empty category field
    - Current logic only matches by category
    - Results in rules not triggering even when service names match
    - Example: Rule for "Cabelo > Coloração" doesn't match appointments with 
      category="" and service="Coloração"

  2. Solution
    - Enhanced matching logic to consider both category and service_name
    - When category is empty in appointment, match by service_name if rule has specific service
    - When category matches, also check service_name for more specific matches
    - Maintain priority: specific service rules over category-only rules

  3. Matching Logic
    - If rule has specific service_name and appointment has it: MATCH (highest priority)
    - If rule category matches appointment category: MATCH
    - If rule has service_name and appointment category is empty but service matches: MATCH
*/

DROP FUNCTION IF EXISTS get_clients_needing_followup(uuid);

CREATE OR REPLACE FUNCTION get_clients_needing_followup(p_user_id uuid)
RETURNS TABLE (
  out_client_id uuid,
  out_client_name text,
  out_client_phone text,
  out_client_phone_country text,
  out_last_service_name text,
  out_last_service_category text,
  out_last_appointment_date date,
  out_days_since_service integer,
  out_followup_rule_id uuid,
  out_followup_days_configured integer,
  out_last_appointment_id uuid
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
      COALESCE(
        (SELECT as2.service_name 
         FROM appointment_services as2 
         WHERE as2.appointment_id = a.id 
         ORDER BY as2.position 
         LIMIT 1),
        a.client_name
      ) as service_name
    FROM appointments a
    WHERE a.user_id = p_user_id
      AND a.client_id IS NOT NULL
      AND a.status IN ('finalizado', 'confirmado')
      AND a.date < CURRENT_DATE
    ORDER BY a.client_id, a.date DESC, a.start_time DESC
  ),
  matched_rules AS (
    -- Match appointments with rules using enhanced logic
    SELECT 
      la.client_id,
      la.appointment_id,
      la.appointment_date,
      la.category,
      la.service_name,
      ar.rule_id,
      ar.followup_days,
      ar.category as rule_category,
      CURRENT_DATE - la.appointment_date as days_since,
      -- Enhanced priority logic
      CASE 
        -- Highest: Rule has specific service and it matches (regardless of category)
        WHEN ar.service_name IS NOT NULL 
             AND (la.service_name ILIKE '%' || ar.service_name || '%')
        THEN 1
        -- Medium: Category matches and no specific service in rule
        WHEN ar.service_name IS NULL 
             AND ar.category != '' 
             AND la.category = ar.category
        THEN 2
        -- Lower: Category matches (fallback)
        WHEN ar.category != '' AND la.category = ar.category
        THEN 3
        ELSE 99
      END as priority
    FROM last_appointments la
    JOIN active_rules ar ON (
      -- Match by specific service name (flexible matching)
      (ar.service_name IS NOT NULL AND la.service_name ILIKE '%' || ar.service_name || '%')
      OR
      -- Match by category if not empty
      (ar.category != '' AND ar.category = la.category)
      OR
      -- Match if both category and service match
      (ar.category = la.category AND 
       (ar.service_name IS NULL OR la.service_name ILIKE '%' || ar.service_name || '%'))
    )
    WHERE CURRENT_DATE - la.appointment_date >= ar.followup_days
      AND priority < 99  -- Exclude non-matches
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
      rule_category,
      followup_days,
      days_since
    FROM matched_rules
    ORDER BY client_id, priority ASC, days_since DESC
  ),
  future_appointments AS (
    -- Identify clients who already have future appointments
    -- Match by service name when available
    SELECT DISTINCT 
      a.client_id,
      a.category,
      COALESCE(
        (SELECT as2.service_name 
         FROM appointment_services as2 
         WHERE as2.appointment_id = a.id 
         ORDER BY as2.position 
         LIMIT 1),
        ''
      ) as service_name
    FROM appointments a
    WHERE a.user_id = p_user_id
      AND a.client_id IS NOT NULL
      AND a.date >= CURRENT_DATE
      AND a.status IN ('pendente', 'confirmado')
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
  LEFT JOIN future_appointments fa ON (
    fa.client_id = pm.client_id AND 
    (
      -- Match by category if available
      (fa.category != '' AND fa.category = pm.rule_category)
      OR
      -- Match by service name if category empty
      (fa.category = '' AND fa.service_name ILIKE '%' || pm.service_name || '%')
      OR
      -- Match if service name contains the last service done
      (fa.service_name != '' AND pm.service_name != '' 
       AND fa.service_name ILIKE '%' || SPLIT_PART(pm.service_name, ' ', 1) || '%')
    )
  )
  WHERE rf.client_id IS NULL  -- Exclude clients contacted in last 7 days
    AND fa.client_id IS NULL  -- Exclude clients with future appointments of same service
  ORDER BY pm.days_since DESC, c.name;
END;
$$;
