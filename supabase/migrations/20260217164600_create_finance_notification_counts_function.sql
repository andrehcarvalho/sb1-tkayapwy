/*
  # Create Finance Notification Counts Function

  1. New Function
    - `get_finance_notification_counts(p_user_id, p_today)`
      - Calculates pending and overdue expenses from product_purchases table
      - Calculates pending and overdue fixed costs from monthly_fixed_costs table
      - Returns counts for this week and overdue items for both categories
  
  2. Logic
    - Expenses: count items with payment_status = 'Pendente' and due_date between today and 7 days from now (this week)
    - Expenses: count items with payment_status = 'Pendente' and due_date < today (overdue)
    - Fixed Costs: count items with is_paid = false and due_date between today and 7 days from now (this week)
    - Fixed Costs: count items with is_paid = false and due_date < today (overdue)
  
  3. Return Structure
    - expenses_this_week: number
    - expenses_overdue: number
    - fixed_costs_this_week: number
    - fixed_costs_overdue: number
*/

CREATE OR REPLACE FUNCTION get_finance_notification_counts(
  p_user_id uuid,
  p_today date
)
RETURNS TABLE (
  expenses_this_week bigint,
  expenses_overdue bigint,
  fixed_costs_this_week bigint,
  fixed_costs_overdue bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_week_end date;
BEGIN
  -- Calculate the end of this week (7 days from today)
  v_week_end := p_today + interval '7 days';
  
  RETURN QUERY
  SELECT
    -- Expenses this week (pending and due between today and 7 days from now)
    (SELECT COUNT(*)
     FROM product_purchases
     WHERE user_id = p_user_id
       AND payment_status = 'Pendente'
       AND due_date IS NOT NULL
       AND due_date >= p_today
       AND due_date <= v_week_end
    )::bigint AS expenses_this_week,
    
    -- Expenses overdue (pending and due before today)
    (SELECT COUNT(*)
     FROM product_purchases
     WHERE user_id = p_user_id
       AND payment_status = 'Pendente'
       AND due_date IS NOT NULL
       AND due_date < p_today
    )::bigint AS expenses_overdue,
    
    -- Fixed costs this week (not paid and due between today and 7 days from now)
    (SELECT COUNT(*)
     FROM monthly_fixed_costs
     WHERE user_id = p_user_id
       AND is_paid = false
       AND due_date IS NOT NULL
       AND due_date >= p_today
       AND due_date <= v_week_end
    )::bigint AS fixed_costs_this_week,
    
    -- Fixed costs overdue (not paid and due before today)
    (SELECT COUNT(*)
     FROM monthly_fixed_costs
     WHERE user_id = p_user_id
       AND is_paid = false
       AND due_date IS NOT NULL
       AND due_date < p_today
    )::bigint AS fixed_costs_overdue;
END;
$$;
