/*
  # Fix Birthday Notification Counts Function

  1. Problem
    - Function was using non-existent column `message_sent`
    - Function was using `birth_date` instead of `birthday_day` and `birthday_month`
    - Function was using `birthday_year` instead of `sent_year`

  2. Solution
    - Check if record exists in birthday_messages (client_id IS NULL means no message sent)
    - Use correct column names: `birthday_day`, `birthday_month`, `sent_year`
    - Fix the logic to match actual table structure

  3. Table Structure
    - clients: has `birthday_day` (int) and `birthday_month` (int)
    - birthday_messages: has `client_id`, `sent_year`, `sent_at`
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
          (DATE_PART('day',
            MAKE_DATE(EXTRACT(YEAR FROM p_today)::int,
                     c.birthday_month,
                     c.birthday_day) - p_today
          ))::int
        ELSE
          -- Birthday was earlier this year, so next occurrence is next year
          (DATE_PART('day',
            MAKE_DATE(EXTRACT(YEAR FROM p_today)::int + 1,
                     c.birthday_month,
                     c.birthday_day) - p_today
          ))::int
      END AS days_until_birthday,
      -- Calculate days since last birthday (0-364)
      CASE
        WHEN c.birthday_month < EXTRACT(MONTH FROM p_today) OR
             (c.birthday_month = EXTRACT(MONTH FROM p_today) AND
              c.birthday_day <= EXTRACT(DAY FROM p_today))
        THEN
          -- Birthday was earlier this year
          (DATE_PART('day',
            p_today - MAKE_DATE(EXTRACT(YEAR FROM p_today)::int,
                                c.birthday_month,
                                c.birthday_day)
          ))::int
        ELSE
          -- Birthday was last year
          (DATE_PART('day',
            p_today - MAKE_DATE(EXTRACT(YEAR FROM p_today)::int - 1,
                                c.birthday_month,
                                c.birthday_day)
          ))::int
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
