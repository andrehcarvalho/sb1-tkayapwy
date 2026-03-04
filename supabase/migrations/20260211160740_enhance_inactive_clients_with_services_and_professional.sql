/*
  # Enhance get_inactive_clients function with multiple services and professional info

  1. New Fields
    - `professional_name` - Name of the professional who performed the last appointment
    - `last_service_name` - All services from last appointment concatenated with ' | ' separator
    - `last_appointment_value` - Gross value of the last appointment (sum of all service prices)

  2. Changes
    - Modified last_service_info CTE to aggregate ALL services using string_agg
    - Added last_professional_info CTE to retrieve professional name from last appointment
    - Added last_appointment_value_info CTE to calculate total value of last appointment
    - Updated RETURNS TABLE to include professional_name
    - Replaced total_spent with last_appointment_value for clarity

  3. Implementation Details
    - Services are ordered by position and concatenated with ' | ' separator
    - Professional name comes directly from appointments.professional_name
    - Appointment value is the sum of unit_price from all appointment_services
    - All calculations are based on the most recent finalized appointment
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
    COALESCE(lpi.professional_name, 'Profissional') AS professional_name,
    la.last_date AS last_appointment_date,
    (CURRENT_DATE - la.last_date)::INTEGER AS days_inactive,
    COALESCE(lavi.appointment_value, 0) AS last_appointment_value,
    COALESCE(cs.appointment_count, 0) AS total_appointments
  FROM last_appointments la
  LEFT JOIN client_stats cs ON cs.client_id = la.client_id
  LEFT JOIN last_service_info lsi ON lsi.client_id = la.client_id
  LEFT JOIN last_professional_info lpi ON lpi.client_id = la.client_id
  LEFT JOIN last_appointment_value_info lavi ON lavi.client_id = la.client_id
  WHERE (CURRENT_DATE - la.last_date) >= p_days_inactive
  ORDER BY days_inactive DESC;
END;
$$;