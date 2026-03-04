/*
  # Fix Service Follow-up Strict Matching Logic

  1. Problem
    - Current function matches by category even when rule specifies a specific service_name
    - Example: Rule for "Coloração" matches "Corte Masculino" because both are category "Cabelo"
    - This causes incorrect clients to appear in follow-up lists

  2. Changes
    - Rewrite matched_rules CTE to be more restrictive
    - When rule has service_name: match ONLY if service contains that term
    - When rule has service_name = NULL: match by category (generic rule)
    - Simplify priority logic to two clear levels:
      * Priority 1: Specific service match (service_name is set and matches)
      * Priority 2: Generic category match (service_name is NULL and category matches)
    
  3. Security
    - Maintains SECURITY DEFINER for RLS compliance
    - No changes to permissions or access control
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
    SELECT DISTINCT ON (a.client_id)
      a.id as appointment_id,
      a.client_id,
      a.date as appointment_date,
      COALESCE(NULLIF(a.category, ''), 
        (SELECT as2.category
         FROM appointment_services as2
         WHERE as2.appointment_id = a.id
         ORDER BY as2.position
         LIMIT 1)
      ) as category,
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
      CASE
        -- Priority 1: Specific service match (rule has service_name and it matches)
        WHEN ar.service_name IS NOT NULL 
             AND ar.service_name != ''
             AND la.service_name ILIKE '%' || ar.service_name || '%'
        THEN 1
        -- Priority 2: Generic category match (rule has NO service_name, matches by category)
        WHEN (ar.service_name IS NULL OR ar.service_name = '')
             AND ar.category != '' 
             AND la.category = ar.category
        THEN 2
        -- No match - exclude
        ELSE 99
      END as priority
    FROM last_appointments la
    CROSS JOIN active_rules ar
    WHERE CURRENT_DATE - la.appointment_date >= ar.followup_days
  ),
  prioritized_matches AS (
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
    WHERE priority < 99
    ORDER BY client_id, priority ASC, days_since DESC
  ),
  future_appointments AS (
    SELECT DISTINCT
      a.client_id,
      COALESCE(NULLIF(a.category, ''),
        (SELECT as2.category
         FROM appointment_services as2
         WHERE as2.appointment_id = a.id
         ORDER BY as2.position
         LIMIT 1)
      ) as category,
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
    SELECT DISTINCT sah.metadata->>'client_id' as client_id
    FROM smart_actions_history sah
    WHERE sah.user_id = p_user_id
      AND sah.action_type = 'service_followup'
      AND sah.completed_at > CURRENT_TIMESTAMP - INTERVAL '7 days'
  )
  SELECT
    pm.client_id as out_client_id,
    c.name as out_client_name,
    c.phone as out_client_phone,
    COALESCE(c.phone_country, 'BR') as out_client_phone_country,
    pm.service_name as out_last_service_name,
    pm.category as out_last_service_category,
    pm.appointment_date as out_last_appointment_date,
    pm.days_since as out_days_since_service,
    pm.rule_id as out_followup_rule_id,
    pm.followup_days as out_followup_days_configured,
    pm.appointment_id as out_last_appointment_id
  FROM prioritized_matches pm
  JOIN clients c ON c.id = pm.client_id
  LEFT JOIN recent_followups rf ON rf.client_id::uuid = pm.client_id
  LEFT JOIN future_appointments fa ON (
    fa.client_id = pm.client_id AND
    (
      (fa.category != '' AND fa.category = pm.rule_category)
      OR
      (fa.category = '' AND fa.service_name ILIKE '%' || pm.service_name || '%')
      OR
      (fa.service_name != '' AND pm.service_name != ''
       AND fa.service_name ILIKE '%' || SPLIT_PART(pm.service_name, ' ', 1) || '%')
    )
  )
  WHERE rf.client_id IS NULL
    AND fa.client_id IS NULL
  ORDER BY pm.days_since DESC, c.name;
END;
$$;
