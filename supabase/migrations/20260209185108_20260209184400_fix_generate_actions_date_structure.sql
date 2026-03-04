/*
  # Fix Smart Actions Date Structure

  ## Changes
  - Update generate_empty_slots_actions_for_day to work with appointments table structure:
    - Uses separate 'date' and 'start_time'/'end_time' columns
    - Properly combines date + time for comparisons
*/

-- Drop and recreate with correct date/time handling
DROP FUNCTION IF EXISTS generate_empty_slots_actions_for_day(uuid, date, text);

CREATE OR REPLACE FUNCTION generate_empty_slots_actions_for_day(
  p_user_id uuid,
  p_target_date date,
  p_action_type text DEFAULT 'empty_slot_today'
)
RETURNS integer AS $$
DECLARE
  v_count integer := 0;
  v_professional record;
  v_salon_hours record;
  v_slot_time time;
  v_slot_end time;
  v_hour integer;
  v_has_appointment boolean;
  v_expires_at timestamptz;
  v_priority integer;
  v_slot_timestamp timestamptz;
BEGIN
  -- Set expiration based on action type
  v_expires_at := CASE 
    WHEN p_action_type = 'empty_slot_today' THEN p_target_date + interval '1 day'
    WHEN p_action_type = 'empty_slot_tomorrow' THEN p_target_date + interval '2 days'
    ELSE p_target_date + interval '7 days'
  END;

  -- Set priority based on urgency
  v_priority := CASE 
    WHEN p_action_type = 'empty_slot_today' THEN 90
    WHEN p_action_type = 'empty_slot_tomorrow' THEN 75
    ELSE 60
  END;

  -- Loop through each professional
  FOR v_professional IN 
    SELECT id, nome as name FROM staff WHERE user_id = p_user_id AND ativo = true
  LOOP
    -- Get salon hours for this day of week
    SELECT * INTO v_salon_hours
    FROM salon_hours
    WHERE user_id = p_user_id
      AND weekday = EXTRACT(DOW FROM p_target_date)::integer
      AND is_open = true
    LIMIT 1;

    IF FOUND THEN
      -- Check each hour slot in working hours
      FOR v_hour IN 
        SELECT generate_series(
          EXTRACT(HOUR FROM v_salon_hours.open_time)::integer,
          LEAST(EXTRACT(HOUR FROM v_salon_hours.close_time)::integer - 1, 18)
        )
      LOOP
        v_slot_time := (v_hour || ':00:00')::time;
        v_slot_end := ((v_hour + 1) || ':00:00')::time;
        v_slot_timestamp := (p_target_date + (v_hour || ' hours')::interval)::timestamptz;

        -- Check if there's an appointment in this slot
        SELECT EXISTS (
          SELECT 1 FROM appointments
          WHERE user_id = p_user_id
            AND professional_id = v_professional.id
            AND date = p_target_date
            AND status NOT IN ('cancelado', 'nao_compareceu')
            AND (
              (start_time >= v_slot_time AND start_time < v_slot_end) OR
              (end_time > v_slot_time AND end_time <= v_slot_end) OR
              (start_time <= v_slot_time AND end_time >= v_slot_end)
            )
        ) INTO v_has_appointment;

        -- If slot is empty, create action (if not already exists)
        IF NOT v_has_appointment THEN
          INSERT INTO smart_actions (
            user_id,
            action_type,
            category,
            priority_score,
            title,
            description,
            metadata,
            status,
            potential_revenue,
            expires_at
          )
          SELECT 
            p_user_id,
            p_action_type,
            'agenda',
            v_priority,
            'Horário vago - ' || v_professional.name || ' às ' || to_char(v_slot_time, 'HH24:MI'),
            'Horário disponível em ' || to_char(p_target_date, 'DD/MM/YYYY') || ' às ' || to_char(v_slot_time, 'HH24:MI'),
            jsonb_build_object(
              'professional_id', v_professional.id,
              'professional_name', v_professional.name,
              'slot_time', v_slot_timestamp,
              'slot_date', p_target_date,
              'slot_hour', v_hour
            ),
            'pending',
            CASE WHEN v_hour >= 14 THEN 90.00 ELSE 70.00 END,
            v_expires_at
          WHERE NOT EXISTS (
            SELECT 1 FROM smart_actions
            WHERE user_id = p_user_id
              AND action_type = p_action_type
              AND status = 'pending'
              AND metadata->>'professional_id' = v_professional.id::text
              AND metadata->>'slot_date' = p_target_date::text
              AND (metadata->>'slot_hour')::integer = v_hour
          );

          GET DIAGNOSTICS v_count = ROW_COUNT;
          IF v_count > 0 THEN
            v_count := v_count + 1;
          END IF;
        END IF;
      END LOOP;
    END IF;
  END LOOP;

  RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION generate_empty_slots_actions_for_day(uuid, date, text) TO authenticated;
