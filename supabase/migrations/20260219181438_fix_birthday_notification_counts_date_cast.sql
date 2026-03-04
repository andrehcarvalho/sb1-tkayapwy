/*
  # Fix Birthday Notification Counts - Add Type Casts

  1. Problem
    - DATE_PART needs interval type, not integer
    - Need to cast birthday_day and birthday_month to integers for MAKE_DATE

  2. Solution
    - Cast the result of date subtraction properly
    - Ensure all date operations use correct types
*/

CREATE OR REPLACE FUNCTION get_birthday_notification_counts(
  p_user_id uuid,
  p_today date
)
RETURNS TABLE (
  pending_next_7_days bigint,
  pending_past_7_days bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH client_birthdays AS (
    SELECT
      c.id,
      c.birthday_day,
      c.birthday_month,
      (bm.client_id IS NOT NULL) AS message_sent,
      -- Calculate days until next birthday (0-364)
      CASE
        WHEN c.birthday_month > EXTRACT(MONTH FROM p_today) OR
             (c.birthday_month = EXTRACT(MONTH FROM p_today) AND
              c.birthday_day >= EXTRACT(DAY FROM p_today))
        THEN
          -- Birthday is later this year
          (MAKE_DATE(EXTRACT(YEAR FROM p_today)::int,
                     c.birthday_month::int,
                     c.birthday_day::int) - p_today)::int
        ELSE
          -- Birthday was earlier this year, so next occurrence is next year
          (MAKE_DATE(EXTRACT(YEAR FROM p_today)::int + 1,
                     c.birthday_month::int,
                     c.birthday_day::int) - p_today)::int
      END AS days_until_birthday,
      -- Calculate days since last birthday (0-364)
      CASE
        WHEN c.birthday_month < EXTRACT(MONTH FROM p_today) OR
             (c.birthday_month = EXTRACT(MONTH FROM p_today) AND
              c.birthday_day <= EXTRACT(DAY FROM p_today))
        THEN
          -- Birthday was earlier this year
          (p_today - MAKE_DATE(EXTRACT(YEAR FROM p_today)::int,
                                c.birthday_month::int,
                                c.birthday_day::int))::int
        ELSE
          -- Birthday was last year
          (p_today - MAKE_DATE(EXTRACT(YEAR FROM p_today)::int - 1,
                                c.birthday_month::int,
                                c.birthday_day::int))::int
      END AS days_since_birthday
    FROM clients c
    LEFT JOIN birthday_messages bm ON (
      bm.client_id = c.id
      AND bm.sent_year = EXTRACT(YEAR FROM p_today)::int
    )
    WHERE c.user_id = p_user_id
      AND c.birthday_day IS NOT NULL
      AND c.birthday_month IS NOT NULL
  )
  SELECT
    -- Count birthdays in the next 7 days without messages sent
    (SELECT COUNT(*)
     FROM client_birthdays
     WHERE days_until_birthday >= 0
       AND days_until_birthday <= 7
       AND message_sent = false
    )::bigint AS pending_next_7_days,

    -- Count birthdays in the past 7 days without messages sent
    (SELECT COUNT(*)
     FROM client_birthdays
     WHERE days_since_birthday > 0
       AND days_since_birthday <= 7
       AND message_sent = false
    )::bigint AS pending_past_7_days;
END;
$$;
