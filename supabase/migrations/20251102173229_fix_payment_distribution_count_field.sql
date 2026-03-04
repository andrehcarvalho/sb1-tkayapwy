/*
  # Fix Payment Distribution Count Field

  1. Changes
    - Rename 'count' field to 'appointment_count' to match frontend expectation
  
  2. Security
    - Function uses security definer to access data within user_id scope
    - RLS policies remain in effect
*/

-- Drop existing function
DROP FUNCTION IF EXISTS get_payment_method_distribution(uuid, date, date);

-- Recreate function with correct field name
CREATE OR REPLACE FUNCTION get_payment_method_distribution(
  p_user_id uuid,
  p_start_date date,
  p_end_date date
)
RETURNS TABLE(
  payment_method text,
  appointment_count bigint,
  total_revenue numeric,
  percentage numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_total_revenue numeric;
BEGIN
  -- Get total revenue for percentage calculation
  SELECT COALESCE(SUM(service_revenue_price), 0)
  INTO v_total_revenue
  FROM appointments
  WHERE user_id = p_user_id
    AND date BETWEEN p_start_date AND p_end_date
    AND status = 'finalizado';

  RETURN QUERY
  SELECT 
    a.payment_method,
    COUNT(a.id) as appointment_count,
    COALESCE(SUM(a.service_revenue_price), 0) as total_revenue,
    CASE 
      WHEN v_total_revenue > 0 THEN 
        (COALESCE(SUM(a.service_revenue_price), 0) / v_total_revenue) * 100
      ELSE 0
    END as percentage
  FROM appointments a
  WHERE a.user_id = p_user_id
    AND a.date BETWEEN p_start_date AND p_end_date
    AND a.status = 'finalizado'
    AND a.payment_method IS NOT NULL
  GROUP BY a.payment_method
  ORDER BY total_revenue DESC;
END;
$$;