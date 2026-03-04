/*
  # Fix Staff Performance - Correct Revenue and Column Names

  1. Problems
    - Function was using wrong column names (is_working, day_of_week)
    - Was calculating revenue only from appointments.service_revenue_price
    - Did not consider appointment_services (multiple services per appointment)
    - Did not apply discount_value correctly

  2. Changes
    - Fix column references to match actual staff_shifts table schema (use weekday)
    - Remove references to non-existent is_working column
    - Calculate revenue WITH appointment_services support
    - Apply discount_value correctly
    - Match the logic used in get_dashboard_kpis

  3. Security
    - Function uses SECURITY DEFINER with user_id scope
*/

CREATE OR REPLACE FUNCTION get_staff_performance(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE(
  staff_id uuid,
  staff_name text,
  total_revenue numeric,
  appointment_count bigint,
  avg_ticket numeric,
  occupancy_rate numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH staff_revenue AS (
    -- Revenue per professional (with appointment_services support)
    SELECT 
      st.id,
      st.nome,
      COALESCE(SUM(
        CASE
          -- If appointment has multiple services, sum them
          WHEN aps_count.service_count > 0
          THEN aps_count.services_total - COALESCE(a.discount_value, 0)
          -- Otherwise, use legacy service_revenue_price field
          ELSE COALESCE(a.service_revenue_price, 0) - COALESCE(a.discount_value, 0)
        END
      ), 0) as revenue,
      COUNT(a.id)::bigint as appt_count
    FROM staff st
    LEFT JOIN appointments a ON st.id = a.professional_id
      AND a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status = 'finalizado'
    LEFT JOIN LATERAL (
      SELECT 
        COUNT(aps.id) as service_count,
        COALESCE(SUM(aps.unit_price), 0) as services_total
      FROM appointment_services aps
      WHERE aps.appointment_id = a.id
    ) aps_count ON true
    WHERE st.user_id = p_user_id
      AND st.ativo = true
    GROUP BY st.id, st.nome
  ),
  staff_available_minutes AS (
    -- Available minutes per professional in the period
    SELECT 
      st.id,
      SUM(
        CASE 
          WHEN ss.start_time IS NOT NULL AND ss.end_time IS NOT NULL
          THEN EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 60
          ELSE 0
        END
      ) * (
        -- Count how many days of this type are in the period
        SELECT COUNT(*)
        FROM generate_series(p_start_date, p_end_date, '1 day'::interval) d
        WHERE CASE 
          WHEN EXTRACT(ISODOW FROM d) = 7 THEN 0
          ELSE EXTRACT(ISODOW FROM d)::integer
        END = ss.weekday
      ) as total_minutes
    FROM staff st
    LEFT JOIN staff_shifts ss ON st.id = ss.staff_id
    WHERE st.user_id = p_user_id
      AND st.ativo = true
    GROUP BY st.id
  ),
  staff_booked_minutes AS (
    -- Occupied minutes per professional in the period
    SELECT 
      st.id,
      COALESCE(SUM(s.duration_minutes), 0) as total_minutes
    FROM staff st
    LEFT JOIN appointments a ON st.id = a.professional_id
      AND a.user_id = p_user_id
      AND a.date BETWEEN p_start_date AND p_end_date
      AND a.status IN ('finalizado', 'pendente')
    LEFT JOIN services s ON a.service_id = s.id
    WHERE st.user_id = p_user_id
      AND st.ativo = true
    GROUP BY st.id
  )
  SELECT 
    sr.id as staff_id,
    sr.nome as staff_name,
    sr.revenue as total_revenue,
    sr.appt_count as appointment_count,
    CASE 
      WHEN sr.appt_count > 0 
      THEN (sr.revenue / sr.appt_count)::numeric
      ELSE 0::numeric
    END as avg_ticket,
    CASE 
      WHEN COALESCE(sam.total_minutes, 0) > 0 
      THEN (COALESCE(sbm.total_minutes, 0) / sam.total_minutes * 100)::numeric
      ELSE 0::numeric
    END as occupancy_rate
  FROM staff_revenue sr
  LEFT JOIN staff_available_minutes sam ON sr.id = sam.id
  LEFT JOIN staff_booked_minutes sbm ON sr.id = sbm.id
  ORDER BY sr.revenue DESC;
END;
$$;
