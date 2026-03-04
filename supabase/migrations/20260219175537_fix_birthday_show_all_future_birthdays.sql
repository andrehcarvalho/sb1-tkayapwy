/*
  # Fix Birthday Filter to Show All Future Birthdays

  1. Problem
    - Current function limits birthdays to only +30 days in the future
    - This excludes all birthdays beyond 30 days, hiding most of the year
    - Example: On Feb 19, only shows birthdays until Mar 21, hiding Mar 24 onwards

  2. Solution
    - Remove the upper limit (30 days) for future birthdays
    - Keep only the lookback filter for past birthdays
    - Show ALL future birthdays for the rest of the year
    
  3. Filter Logic
    - Include if: days_until_birthday >= -lookback_days
    - This means:
      - Past birthdays: only within lookback window (e.g., last 7-30 days)
      - Future birthdays: ALL of them (no upper limit)
      
  4. Expected Results (with lookback_days = 30)
    - Feb 19, 2026:
      - Jan 6 (44 days ago): EXCLUDED (outside lookback)
      - Jan 27 (23 days ago): INCLUDED (within lookback)
      - Feb 5 (14 days ago): INCLUDED (within lookback)
      - Mar 24 (33 days ahead): INCLUDED (future)
      - Apr 7 (47 days ahead): INCLUDED (future)
      - ... all future birthdays through Dec 31: INCLUDED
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
      -- Show ALL birthdays that are either:
      -- 1. Within lookback window (past X days)
      -- 2. In the future (any amount of days ahead)
      (MAKE_DATE(EXTRACT(YEAR FROM CURRENT_DATE)::integer, c.birthday_month, c.birthday_day) - CURRENT_DATE) >= -p_lookback_days
    )
  ORDER BY days_until_birthday ASC;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
