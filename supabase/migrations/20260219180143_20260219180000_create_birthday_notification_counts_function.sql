/*
  # Create Birthday Notification Counts Function

  1. New Function
    - `get_birthday_notification_counts(p_user_id, p_today)`
      - Calculates pending birthday messages for the next 7 days (fixed, not dependent on profile settings)
      - Calculates pending birthday messages from the past 7 days that were missed
      - Returns counts for upcoming and past pending birthdays

  2. Logic
    - Next 7 days: count clients with birthdays in the next 7 days where message_sent = false
    - Past 7 days: count clients with birthdays in the past 7 days where message_sent = false
    - Always uses a fixed 7-day window regardless of user profile settings
    - Birthday matching uses day and month only (year-independent)

  3. Return Structure
    - pending_next_7_days: number of upcoming birthdays (0-7 days) without messages sent
    - pending_past_7_days: number of past birthdays (last 7 days) without messages sent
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
      c.birth_date,
      COALESCE(bm.message_sent, false) AS message_sent,
      -- Calculate days until next birthday (0-364)
      CASE
        WHEN EXTRACT(MONTH FROM c.birth_date) > EXTRACT(MONTH FROM p_today) OR
             (EXTRACT(MONTH FROM c.birth_date) = EXTRACT(MONTH FROM p_today) AND
              EXTRACT(DAY FROM c.birth_date) >= EXTRACT(DAY FROM p_today))
        THEN
          -- Birthday is later this year
          (DATE_PART('day',
            MAKE_DATE(EXTRACT(YEAR FROM p_today)::int,
                     EXTRACT(MONTH FROM c.birth_date)::int,
                     EXTRACT(DAY FROM c.birth_date)::int) - p_today
          ))::int
        ELSE
          -- Birthday was earlier this year, so next occurrence is next year
          (DATE_PART('day',
            MAKE_DATE(EXTRACT(YEAR FROM p_today)::int + 1,
                     EXTRACT(MONTH FROM c.birth_date)::int,
                     EXTRACT(DAY FROM c.birth_date)::int) - p_today
          ))::int
      END AS days_until_birthday,
      -- Calculate days since last birthday (0-364)
      CASE
        WHEN EXTRACT(MONTH FROM c.birth_date) < EXTRACT(MONTH FROM p_today) OR
             (EXTRACT(MONTH FROM c.birth_date) = EXTRACT(MONTH FROM p_today) AND
              EXTRACT(DAY FROM c.birth_date) <= EXTRACT(DAY FROM p_today))
        THEN
          -- Birthday was earlier this year
          (DATE_PART('day',
            p_today - MAKE_DATE(EXTRACT(YEAR FROM p_today)::int,
                                EXTRACT(MONTH FROM c.birth_date)::int,
                                EXTRACT(DAY FROM c.birth_date)::int)
          ))::int
        ELSE
          -- Birthday was last year
          (DATE_PART('day',
            p_today - MAKE_DATE(EXTRACT(YEAR FROM p_today)::int - 1,
                                EXTRACT(MONTH FROM c.birth_date)::int,
                                EXTRACT(DAY FROM c.birth_date)::int)
          ))::int
      END AS days_since_birthday
    FROM clients c
    LEFT JOIN birthday_messages bm ON (
      bm.client_id = c.id
      AND bm.birthday_year = EXTRACT(YEAR FROM p_today)::int
    )
    WHERE c.user_id = p_user_id
      AND c.birth_date IS NOT NULL
      AND c.deleted_at IS NULL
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