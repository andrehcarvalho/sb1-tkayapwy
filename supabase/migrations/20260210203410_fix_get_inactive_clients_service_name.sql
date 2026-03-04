/*
  # Fix get_inactive_clients to retrieve service names correctly
  
  1. Problem
    - The function was looking for service names in appointments.service_id
    - But services are actually stored in the appointment_services table
    - This caused last_service_name to appear blank for many clients
  
  2. Solution
    - Update the last_service_info CTE to query appointment_services table
    - Use the service_name column from appointment_services
    - Handle multiple services per appointment by taking the first one (lowest position)
  
  3. Changes
    - Modified last_service_info CTE to join appointment_services
    - Use aps.service_name directly since it's already stored there
    - Order by appointment date DESC and service position ASC
*/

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
  last_appointment_date DATE,
  days_inactive INTEGER,
  total_spent NUMERIC,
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
      COUNT(*) AS appointment_count,
      COALESCE(SUM(a.service_revenue_price), 0) AS total_revenue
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
      aps.service_name
    FROM appointments a
    INNER JOIN appointment_services aps ON aps.appointment_id = a.id
    WHERE 
      a.user_id = p_user_id
      AND a.status = 'finalizado'
      AND a.client_id IS NOT NULL
    ORDER BY a.client_id, a.date DESC, a.created_at DESC, aps.position ASC
  )
  SELECT 
    la.client_id,
    la.client_name,
    la.client_phone,
    COALESCE(la.client_phone_country, 'BR') AS client_phone_country,
    COALESCE(lsi.service_name, 'Serviço') AS last_service_name,
    la.last_date AS last_appointment_date,
    (CURRENT_DATE - la.last_date)::INTEGER AS days_inactive,
    COALESCE(cs.total_revenue, 0) AS total_spent,
    COALESCE(cs.appointment_count, 0) AS total_appointments
  FROM last_appointments la
  LEFT JOIN client_stats cs ON cs.client_id = la.client_id
  LEFT JOIN last_service_info lsi ON lsi.client_id = la.client_id
  WHERE (CURRENT_DATE - la.last_date) >= p_days_inactive
  ORDER BY days_inactive DESC;
END;
$$;
