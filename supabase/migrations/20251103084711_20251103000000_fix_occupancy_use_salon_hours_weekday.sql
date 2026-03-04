/*
  # Fix Occupancy Rate Calculation - Use salon_hours.weekday

  1. Problem
    - Function was using staff_shifts.weekday (doesn't exist, column is day_of_week)
    - Should use salon_hours.weekday to calculate total available hours
  
  2. Changes
    - Fix occupancy calculation to use salon_hours.weekday
    - Match weekday correctly with date range
  
  3. Security
    - Function uses SECURITY DEFINER with user_id scope
*/

-- Drop and recreate function with correct salon_hours.weekday logic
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

  -- Calculate total available minutes from salon_hours.weekday
  SELECT COALESCE(SUM(
    EXTRACT(EPOCH FROM (sh.close_time - sh.open_time)) / 60
  ), 0)
  INTO v_total_minutes_available
  FROM salon_hours sh
  CROSS JOIN generate_series(p_start_date, p_end_date, '1 day'::interval) AS dates(date)
  WHERE sh.user_id = p_user_id
    AND sh.is_open = true
    AND sh.weekday = CASE 
      WHEN EXTRACT(ISODOW FROM dates.date) = 7 THEN 0
      ELSE EXTRACT(ISODOW FROM dates.date)::integer
    END;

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
    0::numeric as conversion_rate;
END;
$$;