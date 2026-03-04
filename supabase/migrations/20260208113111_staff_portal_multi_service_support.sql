/*
  # Multi-Service Support for Staff Portal

  1. New Functions
    - `staff_portal_appointment_services_list`: Returns all services attached to a specific appointment
      - Parameters: p_token (uuid), p_pin (text), p_appointment_id (uuid)
      - Returns: service_id, service_name, category, unit_price, duration_minutes, service_position

  2. Modified Functions
    - `staff_portal_appointment_create`: Now accepts p_service_ids (uuid[]) instead of single p_service_id
      - Calculates total price and duration from all selected services
      - Inserts one row per service into appointment_services
      - Sets category to first service's category or 'Multiplos Servicos' if >1
    - `staff_portal_appointment_update`: Now accepts p_service_ids (uuid[]) instead of single p_service_id
      - Same multi-service logic as create
      - Deletes old appointment_services and re-inserts
    - `staff_portal_appointments_list`: Now also returns service_ids (uuid[]) column
      - Aggregated from appointment_services table

  3. Security
    - All functions remain SECURITY DEFINER
    - Token + PIN validation on every call
    - Staff can only access their own appointments
*/

-- =====================================================
-- 1. Create staff_portal_appointment_services_list
-- =====================================================
CREATE OR REPLACE FUNCTION staff_portal_appointment_services_list(
  p_token uuid,
  p_pin text,
  p_appointment_id uuid
)
RETURNS TABLE(
  service_id uuid,
  service_name text,
  category text,
  unit_price numeric,
  duration_minutes integer,
  service_position integer
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
  v_staff_id uuid;
  v_stored_pin text;
  v_pin_hash text;
  v_enabled boolean;
BEGIN
  SELECT
    spa.user_id,
    spa.staff_id,
    spa.pin,
    spa.pin_hash,
    COALESCE(spa.is_active, spa.enabled)
  INTO
    v_user_id,
    v_staff_id,
    v_stored_pin,
    v_pin_hash,
    v_enabled
  FROM staff_portal_access spa
  WHERE (spa.token = p_token OR spa.access_token = p_token);

  IF v_user_id IS NULL OR v_enabled = false THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  IF NOT (
    (v_stored_pin IS NOT NULL AND v_stored_pin = p_pin) OR
    (v_pin_hash IS NOT NULL AND v_pin_hash = crypt(p_pin, v_pin_hash))
  ) THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM appointments
    WHERE appointments.id = p_appointment_id
      AND appointments.user_id = v_user_id
      AND appointments.professional_id = v_staff_id
  ) THEN
    RAISE EXCEPTION 'Appointment not found';
  END IF;

  RETURN QUERY
  SELECT
    aps.service_id,
    aps.service_name,
    aps.category,
    aps.unit_price,
    aps.duration_minutes,
    aps.position as service_position
  FROM appointment_services aps
  WHERE aps.appointment_id = p_appointment_id
  ORDER BY aps.position;
END;
$$;

GRANT EXECUTE ON FUNCTION staff_portal_appointment_services_list(uuid, text, uuid) TO anon, authenticated;

-- =====================================================
-- 2. Replace staff_portal_appointment_create (multi-service)
-- =====================================================
DROP FUNCTION IF EXISTS staff_portal_appointment_create(uuid, text, uuid, text, date, time, time, uuid, text, numeric, text);

CREATE OR REPLACE FUNCTION staff_portal_appointment_create(
  p_token uuid,
  p_pin text,
  p_client_id uuid,
  p_client_name text,
  p_date date,
  p_start_time time,
  p_service_ids uuid[],
  p_notes text
)
RETURNS TABLE(
  id uuid,
  client_name text,
  date date,
  start_time time,
  end_time time,
  category text,
  service_revenue_price numeric,
  status text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
  v_staff_id uuid;
  v_staff_name text;
  v_stored_pin text;
  v_pin_hash text;
  v_enabled boolean;
  v_new_appointment_id uuid;
  v_total_price numeric := 0;
  v_total_duration integer := 0;
  v_first_category text;
  v_first_service_id uuid;
  v_category_label text;
  v_end_time time;
  v_sid uuid;
  v_pos integer := 0;
BEGIN
  SELECT
    spa.user_id,
    spa.staff_id,
    staff_table.nome,
    spa.pin,
    spa.pin_hash,
    COALESCE(spa.is_active, spa.enabled)
  INTO
    v_user_id,
    v_staff_id,
    v_staff_name,
    v_stored_pin,
    v_pin_hash,
    v_enabled
  FROM staff_portal_access spa
  JOIN staff staff_table ON staff_table.id = spa.staff_id
  WHERE (spa.token = p_token OR spa.access_token = p_token);

  IF v_user_id IS NULL OR v_enabled = false THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  IF NOT (
    (v_stored_pin IS NOT NULL AND v_stored_pin = p_pin) OR
    (v_pin_hash IS NOT NULL AND v_pin_hash = crypt(p_pin, v_pin_hash))
  ) THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  IF p_client_id IS NULL THEN
    RAISE EXCEPTION 'Cliente e obrigatorio';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM clients
    WHERE clients.id = p_client_id AND clients.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Cliente nao encontrado ou nao pertence ao salao';
  END IF;

  IF p_service_ids IS NULL OR array_length(p_service_ids, 1) IS NULL OR array_length(p_service_ids, 1) = 0 THEN
    RAISE EXCEPTION 'Selecione pelo menos um servico';
  END IF;

  SELECT
    COALESCE(SUM(srv.price), 0),
    COALESCE(SUM(srv.duration_minutes), 0)
  INTO v_total_price, v_total_duration
  FROM services srv
  WHERE srv.id = ANY(p_service_ids) AND srv.user_id = v_user_id;

  IF v_total_duration = 0 THEN
    RAISE EXCEPTION 'Servicos nao encontrados';
  END IF;

  v_first_service_id := p_service_ids[1];

  SELECT srv.category INTO v_first_category
  FROM services srv
  WHERE srv.id = v_first_service_id;

  IF array_length(p_service_ids, 1) > 1 THEN
    v_category_label := 'Multiplos Servicos';
  ELSE
    v_category_label := v_first_category;
  END IF;

  v_end_time := p_start_time + (v_total_duration || ' minutes')::interval;

  INSERT INTO appointments (
    user_id, client_id, client_name, date, start_time, end_time,
    professional_id, professional_name, service_id, category,
    service_revenue_price, discount_value, cost, status,
    requires_confirmation, notes, payment_method
  )
  VALUES (
    v_user_id, p_client_id, p_client_name, p_date, p_start_time, v_end_time,
    v_staff_id, v_staff_name, v_first_service_id, v_category_label,
    v_total_price, 0, 0, 'pendente',
    false, p_notes, NULL
  )
  RETURNING appointments.id INTO v_new_appointment_id;

  FOREACH v_sid IN ARRAY p_service_ids
  LOOP
    v_pos := v_pos + 1;
    INSERT INTO appointment_services (
      appointment_id, service_id, service_name, category,
      unit_price, duration_minutes, professional_id, "position"
    )
    SELECT
      v_new_appointment_id, srv.id, srv.name, srv.category,
      srv.price, srv.duration_minutes, v_staff_id, v_pos
    FROM services srv
    WHERE srv.id = v_sid;
  END LOOP;

  RETURN QUERY
  SELECT
    a.id, a.client_name, a.date, a.start_time, a.end_time,
    a.category, a.service_revenue_price, a.status
  FROM appointments a
  WHERE a.id = v_new_appointment_id;
END;
$$;

GRANT EXECUTE ON FUNCTION staff_portal_appointment_create(uuid, text, uuid, text, date, time, uuid[], text) TO anon, authenticated;

-- =====================================================
-- 3. Replace staff_portal_appointment_update (multi-service)
-- =====================================================
DROP FUNCTION IF EXISTS staff_portal_appointment_update(uuid, text, uuid, uuid, text, date, time, time, uuid, text, numeric, text);

CREATE OR REPLACE FUNCTION staff_portal_appointment_update(
  p_token uuid,
  p_pin text,
  p_appointment_id uuid,
  p_client_id uuid,
  p_client_name text,
  p_date date,
  p_start_time time,
  p_service_ids uuid[],
  p_notes text
)
RETURNS TABLE(
  id uuid,
  client_name text,
  date date,
  start_time time,
  end_time time,
  category text,
  service_revenue_price numeric,
  status text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
  v_staff_id uuid;
  v_staff_name text;
  v_stored_pin text;
  v_pin_hash text;
  v_enabled boolean;
  v_total_price numeric := 0;
  v_total_duration integer := 0;
  v_first_category text;
  v_first_service_id uuid;
  v_category_label text;
  v_end_time time;
  v_sid uuid;
  v_pos integer := 0;
BEGIN
  SELECT
    spa.user_id,
    spa.staff_id,
    staff_table.nome,
    spa.pin,
    spa.pin_hash,
    COALESCE(spa.is_active, spa.enabled)
  INTO
    v_user_id,
    v_staff_id,
    v_staff_name,
    v_stored_pin,
    v_pin_hash,
    v_enabled
  FROM staff_portal_access spa
  JOIN staff staff_table ON staff_table.id = spa.staff_id
  WHERE (spa.token = p_token OR spa.access_token = p_token);

  IF v_user_id IS NULL OR v_enabled = false THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  IF NOT (
    (v_stored_pin IS NOT NULL AND v_stored_pin = p_pin) OR
    (v_pin_hash IS NOT NULL AND v_pin_hash = crypt(p_pin, v_pin_hash))
  ) THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  IF p_client_id IS NULL THEN
    RAISE EXCEPTION 'Cliente e obrigatorio';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM clients
    WHERE clients.id = p_client_id AND clients.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Cliente nao encontrado ou nao pertence ao salao';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM appointments
    WHERE appointments.id = p_appointment_id AND appointments.user_id = v_user_id
  ) THEN
    RAISE EXCEPTION 'Appointment not found';
  END IF;

  IF p_service_ids IS NULL OR array_length(p_service_ids, 1) IS NULL OR array_length(p_service_ids, 1) = 0 THEN
    RAISE EXCEPTION 'Selecione pelo menos um servico';
  END IF;

  SELECT
    COALESCE(SUM(srv.price), 0),
    COALESCE(SUM(srv.duration_minutes), 0)
  INTO v_total_price, v_total_duration
  FROM services srv
  WHERE srv.id = ANY(p_service_ids) AND srv.user_id = v_user_id;

  IF v_total_duration = 0 THEN
    RAISE EXCEPTION 'Servicos nao encontrados';
  END IF;

  v_first_service_id := p_service_ids[1];

  SELECT srv.category INTO v_first_category
  FROM services srv
  WHERE srv.id = v_first_service_id;

  IF array_length(p_service_ids, 1) > 1 THEN
    v_category_label := 'Multiplos Servicos';
  ELSE
    v_category_label := v_first_category;
  END IF;

  v_end_time := p_start_time + (v_total_duration || ' minutes')::interval;

  UPDATE appointments
  SET
    client_id = p_client_id,
    client_name = p_client_name,
    date = p_date,
    start_time = p_start_time,
    end_time = v_end_time,
    service_id = v_first_service_id,
    category = v_category_label,
    service_revenue_price = v_total_price,
    notes = p_notes,
    updated_at = now()
  WHERE appointments.id = p_appointment_id;

  DELETE FROM appointment_services WHERE appointment_services.appointment_id = p_appointment_id;

  FOREACH v_sid IN ARRAY p_service_ids
  LOOP
    v_pos := v_pos + 1;
    INSERT INTO appointment_services (
      appointment_id, service_id, service_name, category,
      unit_price, duration_minutes, professional_id, "position"
    )
    SELECT
      p_appointment_id, srv.id, srv.name, srv.category,
      srv.price, srv.duration_minutes, v_staff_id, v_pos
    FROM services srv
    WHERE srv.id = v_sid;
  END LOOP;

  RETURN QUERY
  SELECT
    a.id, a.client_name, a.date, a.start_time, a.end_time,
    a.category, a.service_revenue_price, a.status
  FROM appointments a
  WHERE a.id = p_appointment_id;
END;
$$;

GRANT EXECUTE ON FUNCTION staff_portal_appointment_update(uuid, text, uuid, uuid, text, date, time, uuid[], text) TO anon, authenticated;

-- =====================================================
-- 4. Update staff_portal_appointments_list to return service_ids
-- =====================================================
DROP FUNCTION IF EXISTS staff_portal_appointments_list(uuid, text, date, date);

CREATE OR REPLACE FUNCTION staff_portal_appointments_list(
  p_token uuid,
  p_pin text,
  p_start date,
  p_end date
)
RETURNS TABLE(
  id uuid,
  client_name text,
  client_phone text,
  date date,
  start_time time,
  end_time time,
  category text,
  service_name text,
  service_revenue_price numeric,
  status text,
  notes text,
  client_id uuid,
  service_ids uuid[]
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
  v_staff_id uuid;
  v_stored_pin text;
  v_pin_hash text;
  v_enabled boolean;
BEGIN
  SELECT
    spa.user_id,
    spa.staff_id,
    spa.pin,
    spa.pin_hash,
    COALESCE(spa.is_active, spa.enabled)
  INTO
    v_user_id,
    v_staff_id,
    v_stored_pin,
    v_pin_hash,
    v_enabled
  FROM staff_portal_access spa
  WHERE (spa.token = p_token OR spa.access_token = p_token);

  IF v_user_id IS NULL OR v_enabled = false THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  IF NOT (
    (v_stored_pin IS NOT NULL AND v_stored_pin = p_pin) OR
    (v_pin_hash IS NOT NULL AND v_pin_hash = crypt(p_pin, v_pin_hash))
  ) THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  RETURN QUERY
  SELECT
    a.id,
    a.client_name,
    c.phone as client_phone,
    a.date,
    a.start_time,
    a.end_time,
    a.category,
    COALESCE(
      (
        SELECT string_agg(aps.service_name, ', ' ORDER BY aps.position)
        FROM appointment_services aps
        WHERE aps.appointment_id = a.id
      ),
      srv.name
    ) as service_name,
    a.service_revenue_price,
    a.status,
    a.notes,
    a.client_id,
    COALESCE(
      (
        SELECT array_agg(aps.service_id ORDER BY aps.position)
        FROM appointment_services aps
        WHERE aps.appointment_id = a.id
      ),
      CASE WHEN a.service_id IS NOT NULL THEN ARRAY[a.service_id] ELSE ARRAY[]::uuid[] END
    ) as service_ids
  FROM appointments a
  LEFT JOIN clients c ON c.id = a.client_id
  LEFT JOIN services srv ON srv.id = a.service_id
  WHERE a.user_id = v_user_id
    AND a.professional_id = v_staff_id
    AND a.date >= p_start
    AND a.date <= p_end
  ORDER BY a.date, a.start_time;
END;
$$;

GRANT EXECUTE ON FUNCTION staff_portal_appointments_list(uuid, text, date, date) TO anon, authenticated;
