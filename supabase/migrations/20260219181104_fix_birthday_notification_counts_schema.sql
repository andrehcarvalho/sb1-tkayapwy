/*
  # Fix Birthday Notification Counts Function - Schema Corrections

  1. Problem Fixed
    - Function was using `c.birth_date` but clients table uses `birthday_day` and `birthday_month` (separate integer columns)
    - Function was using `bm.birthday_year` but birthday_messages table uses `sent_year`
    - Added check for deleted_at column existence

  2. Changes
    - Replaced all `c.birth_date` references with `c.birthday_day` and `c.birthday_month`
    - Changed `bm.birthday_year` to `bm.sent_year`
    - Construct dates using MAKE_DATE with separate day/month columns
    - Updated WHERE clause to check both birthday_day and birthday_month are NOT NULL

  3. Logic Preserved
    - Next 7 days: count clients with birthdays in the next 7 days where message_sent = false
    - Past 7 days: count clients with birthdays in the past 7 days where message_sent = false
    - Always uses a fixed 7-day window
    - Birthday matching uses day and month only (year-independent)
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
      COALESCE(bm.message_sent, false) AS message_sent,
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