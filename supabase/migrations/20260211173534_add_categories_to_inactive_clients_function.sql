/*
  # Add service categories to get_inactive_clients function

  1. New Fields
    - `last_service_categories` - All unique categories from last appointment concatenated with ' | ' separator

  2. Changes
    - Added last_categories_info CTE to aggregate unique categories from appointment_services
    - Updated RETURNS TABLE to include last_service_categories
    - Maintains all existing functionality while adding category information

  3. Implementation Details
    - Categories are deduplicated using DISTINCT within string_agg
    - Categories are ordered alphabetically for consistency
    - Based on the most recent finalized appointment per client
*/

-- Drop the existing function first to allow return type change
DROP FUNCTION IF EXISTS get_inactive_clients(UUID, INTEGER);

CREATE OR REPLACE FUNCTION get_inactive_clients(
  p_user_id UUID,
  p_days_inactive INTEGER DEFAULT 60
)
RETURNS TABLE (
  client_id UUID,
  client_name TEXT,
  client_phone TEXT,
  client_phone_country TEXT,
  last_service_name TEXT,
  last_service_categories TEXT,
  professional_name TEXT,
  last_appointment_date DATE,
  days_inactive INTEGER,
  last_appointment_value NUMERIC,
  total_appointments BIGINT
)
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
  RETURN QUERY
  WITH last_appointments AS (
    SELECT
      c.id AS client_id,
      c.name AS client_name,
      c.phone AS client_phone,
      c.phone_country AS client_phone_country,
      MAX(a.date) AS last_date
    FROM clients c
    INNER JOIN appointments a ON a.client_id = c.id
    WHERE
      c.user_id = p_user_id
      AND a.user_id = p_user_id
      AND a.status = 'finalizado'
    GROUP BY c.id, c.name, c.phone, c.phone_country
  ),
  client_stats AS (
    SELECT
      a.client_id,
      COUNT(*) AS appointment_count
    FROM appointments a
    WHERE
      a.user_id = p_user_id
      AND a.status = 'finalizado'
      AND a.client_id IS NOT NULL
    GROUP BY a.client_id
  ),
  last_service_info AS (
    SELECT DISTINCT ON (a.client_id)
      a.client_id,
      string_agg(aps.service_name, ' | ' ORDER BY aps.position) AS services_list
    FROM appointments a
    INNER JOIN appointment_services aps ON aps.appointment_id = a.id
    WHERE
      a.user_id = p_user_id
      AND a.status = 'finalizado'
      AND a.client_id IS NOT NULL
    GROUP BY a.client_id, a.date, a.created_at
    ORDER BY a.client_id, a.date DESC, a.created_at DESC
  ),
  last_categories_info AS (
    SELECT DISTINCT ON (a.client_id)
      a.client_id,
      string_agg(DISTINCT aps.category, ' | ' ORDER BY aps.category) AS categories_list
    FROM appointments a
    INNER JOIN appointment_services aps ON aps.appointment_id = a.id
    WHERE
      a.user_id = p_user_id
      AND a.status = 'finalizado'
      AND a.client_id IS NOT NULL
    GROUP BY a.client_id, a.date, a.created_at
    ORDER BY a.client_id, a.date DESC, a.created_at DESC
  ),
  last_professional_info AS (
    SELECT DISTINCT ON (a.client_id)
      a.client_id,
      a.professional_name
    FROM appointments a
    WHERE
      a.user_id = p_user_id
      AND a.status = 'finalizado'
      AND a.client_id IS NOT NULL
    ORDER BY a.client_id, a.date DESC, a.created_at DESC
  ),
  last_appointment_value_info AS (
    SELECT DISTINCT ON (a.client_id)
      a.client_id,
      COALESCE(SUM(aps.unit_price), 0) AS appointment_value
    FROM appointments a
    INNER JOIN appointment_services aps ON aps.appointment_id = a.id
    WHERE
      a.user_id = p_user_id
      AND a.status = 'finalizado'
      AND a.client_id IS NOT NULL
    GROUP BY a.client_id, a.date, a.created_at
    ORDER BY a.client_id, a.date DESC, a.created_at DESC
  )
  SELECT
    la.client_id,
    la.client_name,
    la.client_phone,
    COALESCE(la.client_phone_country, 'BR') AS client_phone_country,
    COALESCE(lsi.services_list, 'Serviço') AS last_service_name,
    COALESCE(lci.categories_list, 'Categoria') AS last_service_categories,
    COALESCE(lpi.professional_name, 'Profissional') AS professional_name,
    la.last_date AS last_appointment_date,
    (CURRENT_DATE - la.last_date)::INTEGER AS days_inactive,
    COALESCE(lavi.appointment_value, 0) AS last_appointment_value,
    COALESCE(cs.appointment_count, 0) AS total_appointments
  FROM last_appointments la
  LEFT JOIN client_stats cs ON cs.client_id = la.client_id
  LEFT JOIN last_service_info lsi ON lsi.client_id = la.client_id
  LEFT JOIN last_categories_info lci ON lci.client_id = la.client_id
  LEFT JOIN last_professional_info lpi ON lpi.client_id = la.client_id
  LEFT JOIN last_appointment_value_info lavi ON lavi.client_id = la.client_id
  WHERE (CURRENT_DATE - la.last_date) >= p_days_inactive
  ORDER BY days_inactive DESC;
END;
$$;