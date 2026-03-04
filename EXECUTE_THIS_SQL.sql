-- =====================================================
-- EXECUTE TODO ESTE SQL NO SUPABASE SQL EDITOR
-- =====================================================

-- 1. Habilitar extensão trigram
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 2. Drop funções antigas (se existirem)
DROP FUNCTION IF EXISTS staff_portal_appointments_list(uuid, text, date, date);
DROP FUNCTION IF EXISTS staff_portal_appointment_create(uuid, text, uuid, text, date, time, time, uuid, text, numeric, text);
DROP FUNCTION IF EXISTS staff_portal_appointment_update(uuid, text, uuid, uuid, text, date, time, time, uuid, text, numeric, text);
DROP FUNCTION IF EXISTS staff_portal_clients_search(uuid, text, text);

-- 3. Criar função de busca de clientes
CREATE FUNCTION staff_portal_clients_search(
  p_token uuid,
  p_pin text,
  p_search_term text
)
RETURNS TABLE(
  id uuid,
  name text,
  phone text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
  v_staff_id uuid;
BEGIN
  SELECT spa.user_id, spa.staff_id
  INTO v_user_id, v_staff_id
  FROM staff_portal_access spa
  WHERE spa.access_token = p_token
    AND spa.pin = p_pin
    AND spa.is_active = true;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  RETURN QUERY
  SELECT c.id, c.name, c.phone
  FROM clients c
  WHERE c.user_id = v_user_id
    AND c.name ILIKE '%' || p_search_term || '%'
  ORDER BY c.name
  LIMIT 10;
END;
$$;

-- 4. Criar função de listagem de agendamentos
CREATE FUNCTION staff_portal_appointments_list(
  p_token uuid,
  p_pin text,
  p_start_date date,
  p_end_date date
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
  client_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
  v_staff_id uuid;
BEGIN
  SELECT spa.user_id, spa.staff_id
  INTO v_user_id, v_staff_id
  FROM staff_portal_access spa
  WHERE spa.access_token = p_token
    AND spa.pin = p_pin
    AND spa.is_active = true;

  IF v_user_id IS NULL THEN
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
    s.name as service_name,
    a.service_revenue_price,
    a.status,
    a.notes,
    a.client_id
  FROM appointments a
  LEFT JOIN clients c ON c.id = a.client_id
  LEFT JOIN services s ON s.id = a.service_id
  WHERE a.user_id = v_user_id
    AND a.professional_id = v_staff_id
    AND a.date >= p_start_date
    AND a.date <= p_end_date
  ORDER BY a.date, a.start_time;
END;
$$;

-- 5. Criar função de criar agendamento
CREATE FUNCTION staff_portal_appointment_create(
  p_token uuid,
  p_pin text,
  p_client_id uuid,
  p_client_name text,
  p_date date,
  p_start_time time,
  p_end_time time,
  p_service_id uuid,
  p_category text,
  p_service_revenue_price numeric,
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
  v_new_appointment_id uuid;
BEGIN
  SELECT spa.user_id, spa.staff_id, s.nome
  INTO v_user_id, v_staff_id, v_staff_name
  FROM staff_portal_access spa
  JOIN staff s ON s.id = spa.staff_id
  WHERE spa.access_token = p_token
    AND spa.pin = p_pin
    AND spa.is_active = true;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  INSERT INTO appointments (
    user_id, client_id, client_name, date, start_time, end_time,
    professional_id, professional_name, service_id, category,
    service_revenue_price, discount_value, cost, status,
    requires_confirmation, notes, payment_method
  )
  VALUES (
    v_user_id, p_client_id, p_client_name, p_date, p_start_time, p_end_time,
    v_staff_id, v_staff_name, p_service_id, p_category,
    p_service_revenue_price, 0, 0, 'pendente', false, p_notes, ''
  )
  RETURNING appointments.id INTO v_new_appointment_id;

  RETURN QUERY
  SELECT a.id, a.client_name, a.date, a.start_time, a.end_time,
         a.category, a.service_revenue_price, a.status
  FROM appointments a
  WHERE a.id = v_new_appointment_id;
END;
$$;

-- 6. Criar índice de performance
CREATE INDEX IF NOT EXISTS idx_clients_name_search 
ON clients USING gin (name gin_trgm_ops);

-- 7. Verificar se as funções foram criadas
SELECT 
  routine_name, 
  routine_type,
  data_type as return_type
FROM information_schema.routines 
WHERE routine_schema = 'public' 
  AND routine_name LIKE 'staff_portal%'
ORDER BY routine_name;
