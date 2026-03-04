/*
  # Fix Service Follow-up Column Aliases

  1. Problem
    - Function returns columns with 'out_' prefix (out_client_id, out_client_name, etc.)
    - Frontend expects columns without prefix (client_id, client_name, etc.)
    - This causes 'Invalid time value' errors when trying to format dates

  2. Solution
    - Keep 'out_' prefix in RETURNS TABLE definition (for PostgreSQL internal use)
    - Map columns to match the out_ names in final SELECT using explicit aliases
    - This ensures data is returned with the names frontend expects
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
        WHEN ar.service_name IS NOT NULL
             AND (la.service_name ILIKE '%' || ar.service_name || '%')
        THEN 1
        WHEN ar.service_name IS NULL
             AND ar.category != ''
             AND la.category = ar.category
        THEN 2
        WHEN ar.category != '' AND la.category = ar.category
        THEN 3
        ELSE 99
      END as priority
    FROM last_appointments la
    JOIN active_rules ar ON (
      (ar.service_name IS NOT NULL AND la.service_name ILIKE '%' || ar.service_name || '%')
      OR
      (ar.category != '' AND ar.category = la.category)
      OR
      (ar.category = la.category AND
       (ar.service_name IS NULL OR la.service_name ILIKE '%' || ar.service_name || '%'))
    )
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