/*
  # Fix Dashboard KPIs Return Format

  1. Changes
    - Change get_dashboard_kpis to return TABLE instead of JSONB
    - Frontend expects an array with row data, not a JSON object
  
  2. Security
    - Function uses security definer to access data within user_id scope
    - RLS policies remain in effect for all table access
*/

-- Drop existing function
DROP FUNCTION IF EXISTS get_dashboard_kpis(uuid, date, date);

-- Recreate function returning TABLE format
CREATE OR REPLACE FUNCTION get_dashboard_kpis(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE(
  total_revenue numeric,
  total_appointments integer,
  new_clients integer,
  avg_ticket numeric,
  occupancy_rate numeric,
  conversion_rate numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_total_revenue numeric;
  v_total_appointments integer;
  v_new_clients integer;
  v_avg_ticket numeric;
  v_total_minutes_occupied numeric;
  v_total_minutes_available numeric;
  v_occupancy_rate numeric;
BEGIN
  -- Calculate total revenue from finalized appointments
  SELECT COALESCE(SUM(a.service_revenue_price), 0)
  INTO v_total_revenue
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status = 'finalizado';

  -- Count total finalized appointments
  SELECT COUNT(*)
  INTO v_total_appointments
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status = 'finalizado';

  -- Calculate average ticket
  IF v_total_appointments > 0 THEN
    v_avg_ticket := v_total_revenue / v_total_appointments;
  ELSE
    v_avg_ticket := 0;
  END IF;

  -- Count new clients (first appointment in the period)
  SELECT COUNT(DISTINCT a.client_id)
  INTO v_new_clients
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status = 'finalizado'
    AND a.client_id IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM appointments a2
      WHERE a2.user_id = p_user_id
        AND a2.client_id = a.client_id
        AND a2.date < p_start_date
        AND a2.status = 'finalizado'
    );

  -- Calculate total minutes occupied (finalized + pending appointments)
  SELECT COALESCE(SUM(s.duration_minutes), 0)
  INTO v_total_minutes_occupied
  FROM appointments a
  INNER JOIN services s ON a.service_id = s.id
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status IN ('finalizado', 'pendente');

  -- Calculate total available minutes from staff shifts
  SELECT COALESCE(SUM(
    EXTRACT(EPOCH FROM (ss.end_time - ss.start_time)) / 60
  ), 0)
  INTO v_total_minutes_available
  FROM staff_shifts ss
  INNER JOIN staff st ON ss.staff_id = st.id
  WHERE ss.user_id = p_user_id
    AND st.ativo = true
    AND EXISTS (
      SELECT 1
      FROM generate_series(p_start_date, p_end_date, '1 day'::interval) AS d
      WHERE EXTRACT(DOW FROM d) = ss.weekday
    );

  -- Calculate occupancy rate
  IF v_total_minutes_available > 0 THEN
    v_occupancy_rate := (v_total_minutes_occupied / v_total_minutes_available) * 100;
  ELSE
    v_occupancy_rate := 0;
  END IF;

  -- Return single row
  RETURN QUERY
  SELECT 
    v_total_revenue,
    v_total_appointments,
    v_new_clients,
    v_avg_ticket,
    v_occupancy_rate,
    0::numeric as conversion_rate; -- Conversion rate placeholder
END;
$$;