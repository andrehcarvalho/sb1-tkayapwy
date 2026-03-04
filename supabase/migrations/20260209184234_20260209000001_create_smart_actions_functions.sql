/*
  # Create Smart Actions Functions

  ## Overview
  Creates database functions to generate and manage intelligent actions.

  ## Functions

  ### `generate_empty_slots_actions`
  Generates actions for empty time slots in the schedule
  - Analyzes appointments for next 7 days
  - Identifies gaps in professional schedules
  - Creates smart_actions records with suggested clients
  - Returns count of actions generated

  ### `get_pending_actions_count`
  Returns count of pending actions for a user by category

  ### `complete_smart_action`
  Marks an action as completed and moves it to history
  
  ### `get_client_suggestions_for_slot`
  Returns best client matches for a specific time slot based on:
  - Historical booking patterns
  - Service preferences
  - Time since last appointment
  - Professional preference

  ### `cleanup_expired_actions`
  Moves expired actions to history automatically
*/

-- Function to get pending actions count by category
CREATE OR REPLACE FUNCTION get_pending_actions_count(p_user_id uuid)
RETURNS TABLE (
  category text,
  count bigint
) AS $$
BEGIN
  RETURN QUERY
  SELECT 
    sa.category,
    COUNT(*)::bigint
  FROM smart_actions sa
  WHERE sa.user_id = p_user_id
    AND sa.status = 'pending'
    AND (sa.expires_at IS NULL OR sa.expires_at > now())
  GROUP BY sa.category;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to complete a smart action
CREATE OR REPLACE FUNCTION complete_smart_action(
  p_action_id uuid,
  p_user_id uuid,
  p_result text,
  p_notes text DEFAULT NULL,
  p_actual_revenue numeric DEFAULT 0
)
RETURNS boolean AS $$
DECLARE
  v_action smart_actions%ROWTYPE;
BEGIN
  -- Get the action
  SELECT * INTO v_action
  FROM smart_actions
  WHERE id = p_action_id AND user_id = p_user_id;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  -- Insert into history
  INSERT INTO smart_actions_history (
    user_id,
    action_id,
    action_type,
    category,
    result,
    notes,
    actual_revenue,
    metadata,
    completed_at
  ) VALUES (
    p_user_id,
    p_action_id,
    v_action.action_type,
    v_action.category,
    p_result,
    p_notes,
    p_actual_revenue,
    v_action.metadata,
    now()
  );

  -- Update action status
  UPDATE smart_actions
  SET status = 'completed',
      updated_at = now()
  WHERE id = p_action_id;

  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to cleanup expired actions
CREATE OR REPLACE FUNCTION cleanup_expired_actions()
RETURNS integer AS $$
DECLARE
  v_count integer;
BEGIN
  -- Move expired actions to history
  WITH expired AS (
    SELECT * FROM smart_actions
    WHERE status = 'pending'
      AND expires_at IS NOT NULL
      AND expires_at <= now()
  )
  INSERT INTO smart_actions_history (
    user_id,
    action_id,
    action_type,
    category,
    result,
    metadata,
    completed_at
  )
  SELECT 
    user_id,
    id,
    action_type,
    category,
    'expired',
    metadata,
    now()
  FROM expired;

  GET DIAGNOSTICS v_count = ROW_COUNT;

  -- Update expired actions
  UPDATE smart_actions
  SET status = 'expired',
      updated_at = now()
  WHERE status = 'pending'
    AND expires_at IS NOT NULL
    AND expires_at <= now();

  RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get client suggestions for a time slot
CREATE OR REPLACE FUNCTION get_client_suggestions_for_slot(
  p_user_id uuid,
  p_professional_id uuid,
  p_slot_time timestamptz,
  p_limit integer DEFAULT 5
)
RETURNS TABLE (
  client_id uuid,
  client_name text,
  client_phone text,
  last_service text,
  days_since_last_visit integer,
  preferred_service text,
  match_score integer
) AS $$
BEGIN
  RETURN QUERY
  WITH client_history AS (
    SELECT 
      c.id,
      c.name,
      c.phone,
      MAX(a.start_time) as last_visit,
      COUNT(a.id) as visit_count,
      EXTRACT(DOW FROM p_slot_time)::integer as slot_dow,
      EXTRACT(HOUR FROM p_slot_time)::integer as slot_hour
    FROM clients c
    LEFT JOIN appointments a ON a.client_id = c.id AND a.user_id = p_user_id
    WHERE c.user_id = p_user_id
      AND c.active = true
    GROUP BY c.id, c.name, c.phone
  ),
  client_preferences AS (
    SELECT 
      ch.id,
      ch.name,
      ch.phone,
      ch.last_visit,
      ch.visit_count,
      COALESCE(EXTRACT(DAY FROM (now() - ch.last_visit))::integer, 999) as days_since,
      -- Get most common service
      (
        SELECT s.name
        FROM appointment_services aps
        JOIN services s ON s.id = aps.service_id
        JOIN appointments a ON a.id = aps.appointment_id
        WHERE a.client_id = ch.id AND a.user_id = p_user_id
        GROUP BY s.id, s.name
        ORDER BY COUNT(*) DESC
        LIMIT 1
      ) as preferred_svc,
      -- Calculate match score
      (
        -- Base score for visit history (max 30 points)
        LEAST(ch.visit_count * 5, 30) +
        -- Points for time since last visit (max 40 points)
        CASE 
          WHEN EXTRACT(DAY FROM (now() - ch.last_visit))::integer BETWEEN 14 AND 30 THEN 40
          WHEN EXTRACT(DAY FROM (now() - ch.last_visit))::integer BETWEEN 31 AND 60 THEN 30
          WHEN EXTRACT(DAY FROM (now() - ch.last_visit))::integer BETWEEN 7 AND 13 THEN 20
          WHEN EXTRACT(DAY FROM (now() - ch.last_visit))::integer > 60 THEN 25
          ELSE 10
        END +
        -- Points for preferred professional (max 30 points)
        CASE 
          WHEN EXISTS (
            SELECT 1 FROM appointments a
            WHERE a.client_id = ch.id 
              AND a.professional_id = p_professional_id
              AND a.user_id = p_user_id
          ) THEN 30
          ELSE 0
        END
      ) as score
    FROM client_history ch
  )
  SELECT 
    cp.id,
    cp.name,
    cp.phone,
    cp.preferred_svc,
    cp.days_since,
    cp.preferred_svc,
    cp.score
  FROM client_preferences cp
  WHERE cp.last_visit IS NOT NULL  -- Only clients with history
  ORDER BY cp.score DESC, cp.days_since DESC
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to generate empty slots actions for a specific day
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
  v_slot_time timestamptz;
  v_slot_end timestamptz;
  v_hour integer;
  v_has_appointment boolean;
  v_expires_at timestamptz;
  v_priority integer;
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
    SELECT id, name FROM staff WHERE user_id = p_user_id AND active = true
  LOOP
    -- Get salon hours for this day of week
    SELECT * INTO v_salon_hours
    FROM salon_hours
    WHERE user_id = p_user_id
      AND day_of_week = EXTRACT(DOW FROM p_target_date)::integer
      AND is_open = true;

    IF FOUND THEN
      -- Check each hour slot in working hours
      FOR v_hour IN 
        SELECT generate_series(
          EXTRACT(HOUR FROM v_salon_hours.open_time)::integer,
          EXTRACT(HOUR FROM v_salon_hours.close_time)::integer - 1
        )
      LOOP
        v_slot_time := p_target_date + (v_hour || ' hours')::interval;
        v_slot_end := v_slot_time + interval '1 hour';

        -- Check if there's an appointment in this slot
        SELECT EXISTS (
          SELECT 1 FROM appointments
          WHERE user_id = p_user_id
            AND professional_id = v_professional.id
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
            expires_at
          )
          SELECT 
            p_user_id,
            p_action_type,
            'agenda',
            v_priority,
            'Horário vago - ' || v_professional.name || ' às ' || to_char(v_slot_time, 'HH24:MI'),
            'Horário disponível em ' || to_char(v_slot_time, 'DD/MM/YYYY') || ' às ' || to_char(v_slot_time, 'HH24:MI'),
            jsonb_build_object(
              'professional_id', v_professional.id,
              'professional_name', v_professional.name,
              'slot_time', v_slot_time,
              'slot_date', p_target_date,
              'slot_hour', v_hour
            ),
            'pending',
            v_expires_at
          WHERE NOT EXISTS (
            SELECT 1 FROM smart_actions
            WHERE user_id = p_user_id
              AND action_type = p_action_type
              AND status = 'pending'
              AND metadata->>'slot_time' = v_slot_time::text
              AND metadata->>'professional_id' = v_professional.id::text
          );

          IF FOUND THEN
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
GRANT EXECUTE ON FUNCTION get_pending_actions_count(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION complete_smart_action(uuid, uuid, text, text, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION cleanup_expired_actions() TO authenticated;
GRANT EXECUTE ON FUNCTION get_client_suggestions_for_slot(uuid, uuid, timestamptz, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION generate_empty_slots_actions_for_day(uuid, date, text) TO authenticated;
