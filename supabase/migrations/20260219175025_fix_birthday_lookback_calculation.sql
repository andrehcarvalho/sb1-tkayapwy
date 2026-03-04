/*
  # Fix Birthday Lookback Calculation
  
  1. Problem
    - The function `get_clients_with_birthday_status` was calculating days_until_birthday incorrectly
    - When a birthday has already passed in the current year, it was calculating days to NEXT year
    - This caused birthdays within the lookback window to not appear
  
  2. Solution
    - Fix the calculation to return NEGATIVE days for past birthdays in current year
    - Simplify the WHERE clause to correctly filter birthdays within lookback window
    
  3. Example
    - Today: Feb 19, 2026
    - Birthday: Jan 27, 2026 (already passed 23 days ago)
    - Old behavior: days_until_birthday = 342 (calculating to Jan 27, 2027)
    - New behavior: days_until_birthday = -23 (23 days ago)
*/

CREATE OR REPLACE FUNCTION get_clients_with_birthday_status(
  p_user_id uuid,
  p_lookback_days integer DEFAULT 7
)
RETURNS TABLE (
  id uuid,
  name text,
  phone text,
  email text,
  birthday_day integer,
  birthday_month integer,
  message_sent boolean,
  sent_at timestamptz,
  sent_notes text,
  days_until_birthday integer
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    c.id,
    c.name,
    c.phone,
    c.email,
    c.birthday_day,
    c.birthday_month,
    CASE WHEN bm.id IS NOT NULL THEN true ELSE false END as message_sent,
    bm.sent_at,
    bm.notes as sent_notes,
    -- Calculate days until birthday (negative if past in current year)
    (MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::integer, c.birthday_month, c.birthday_day) - CURRENT_DATE)::integer as days_until_birthday
  FROM clients c
  LEFT JOIN birthday_messages bm ON (
    bm.client_id = c.id 
    AND bm.user_id = p_user_id 
    AND bm.sent_year = EXTRACT(YEAR FROM CURRENT_DATE)
  )
  WHERE 
    c.user_id = p_user_id
    AND c.birthday_day IS NOT NULL
    AND c.birthday_month IS NOT NULL
    AND (
      -- Birthday this year is within lookback window (past X days) OR upcoming within 30 days
      (MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::integer, c.birthday_month, c.birthday_day) - CURRENT_DATE) >= -p_lookback_days
      AND
      (MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::integer, c.birthday_month, c.birthday_day) - CURRENT_DATE) <= 30
    )
  ORDER BY days_until_birthday ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
