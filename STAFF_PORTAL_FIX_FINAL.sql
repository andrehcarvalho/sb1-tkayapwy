/*
  # CORREÇÃO DEFINITIVA - Staff Portal Functions

  Este script corrige TODOS os problemas identificados:

  1. Usa os nomes corretos das colunas:
     - token (não access_token)
     - pin_hash com bcrypt (não pin em texto plano)
     - enabled (não is_active)

  2. Usa os nomes corretos dos parâmetros que o TypeScript envia:
     - p_start e p_end (não p_start_date e p_end_date)

  3. Inclui todas as funções do portal do profissional
*/

-- =====================================================
-- 0. Habilitar extensões necessárias
-- =====================================================
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- =====================================================
-- 1. DROP todas as versões antigas das funções
-- =====================================================
DROP FUNCTION IF EXISTS staff_portal_appointments_list(uuid, text, date, date);
DROP FUNCTION IF EXISTS staff_portal_appointments_list(uuid, text, text, text);
DROP FUNCTION IF EXISTS staff_portal_clients_search(uuid, text, text);
DROP FUNCTION IF EXISTS staff_portal_appointment_create(uuid, text, uuid, text, date, time, time, uuid, text, numeric, text);
DROP FUNCTION IF EXISTS staff_portal_appointment_update(uuid, text, uuid, uuid, text, date, time, time, uuid, text, numeric, text);
DROP FUNCTION IF EXISTS staff_portal_services_list(uuid, text);

-- =====================================================
-- 2. Função: Lista de Agendamentos do Profissional
-- =====================================================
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
  client_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
  v_staff_id uuid;
BEGIN
  -- Validar token e PIN usando os nomes corretos das colunas
  SELECT spa.user_id, spa.staff_id
  INTO v_user_id, v_staff_id
  FROM staff_portal_access spa
  WHERE spa.token = p_token
    AND crypt(p_pin, spa.pin_hash) = spa.pin_hash
    AND spa.enabled = true;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  -- Retornar agendamentos do profissional no período
  RETURN QUERY
  SELECT
    appointments.id,
    appointments.client_name,
    clients.phone as client_phone,
    appointments.date,
    appointments.start_time,
    appointments.end_time,
    appointments.category,
    services.name as service_name,
    appointments.service_revenue_price,
    appointments.status,
    COALESCE(appointments.notes, '') as notes,
    appointments.client_id
  FROM appointments
  LEFT JOIN clients ON clients.id = appointments.client_id AND clients.user_id = v_user_id
  LEFT JOIN services ON services.id = appointments.service_id AND services.user_id = v_user_id
  WHERE appointments.user_id = v_user_id
    AND appointments.professional_id = v_staff_id
    AND appointments.date >= p_start
    AND appointments.date <= p_end
  ORDER BY appointments.date, appointments.start_time;
END;
$$;

GRANT EXECUTE ON FUNCTION staff_portal_appointments_list(uuid, text, date, date) TO public;

-- =====================================================
-- 3. Função: Buscar Clientes
-- =====================================================
CREATE OR REPLACE FUNCTION staff_portal_clients_search(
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
  -- Validar token e PIN
  SELECT spa.user_id, spa.staff_id
  INTO v_user_id, v_staff_id
  FROM staff_portal_access spa
  WHERE spa.token = p_token
    AND crypt(p_pin, spa.pin_hash) = spa.pin_hash
    AND spa.enabled = true;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  -- Buscar clientes por nome ou telefone
  RETURN QUERY
  SELECT
    clients.id,
    clients.name,
    clients.phone
  FROM clients
  WHERE clients.user_id = v_user_id
    AND (
      clients.name ILIKE '%' || p_search_term || '%'
      OR clients.phone ILIKE '%' || p_search_term || '%'
    )
  ORDER BY clients.name
  LIMIT 20;
END;
$$;

GRANT EXECUTE ON FUNCTION staff_portal_clients_search(uuid, text, text) TO public;

-- =====================================================
-- 4. Função: Criar Agendamento
-- =====================================================
CREATE OR REPLACE FUNCTION staff_portal_appointment_create(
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
  -- Validar token e PIN
  SELECT spa.user_id, spa.staff_id, s.nome
  INTO v_user_id, v_staff_id, v_staff_name
  FROM staff_portal_access spa
  JOIN staff s ON s.id = spa.staff_id
  WHERE spa.token = p_token
    AND crypt(p_pin, spa.pin_hash) = spa.pin_hash
    AND spa.enabled = true;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  -- Inserir novo agendamento
  INSERT INTO appointments (
    user_id,
    client_id,
    client_name,
    date,
    start_time,
    end_time,
    professional_id,
    professional_name,
    service_id,
    category,
    service_revenue_price,
    discount_value,
    cost,
    status,
    requires_confirmation,
    notes,
    payment_method
  )
  VALUES (
    v_user_id,
    p_client_id,
    p_client_name,
    p_date,
    p_start_time,
    p_end_time,
    v_staff_id,
    v_staff_name,
    p_service_id,
    p_category,
    p_service_revenue_price,
    0,
    0,
    'pendente',
    false,
    p_notes,
    ''
  )
  RETURNING appointments.id INTO v_new_appointment_id;

  -- Retornar agendamento criado
  RETURN QUERY
  SELECT
    appointments.id,
    appointments.client_name,
    appointments.date,
    appointments.start_time,
    appointments.end_time,
    appointments.category,
    appointments.service_revenue_price,
    appointments.status
  FROM appointments
  WHERE appointments.id = v_new_appointment_id;
END;
$$;

GRANT EXECUTE ON FUNCTION staff_portal_appointment_create(uuid, text, uuid, text, date, time, time, uuid, text, numeric, text) TO public;

-- =====================================================
-- 5. Função: Atualizar Agendamento
-- =====================================================
CREATE OR REPLACE FUNCTION staff_portal_appointment_update(
  p_token uuid,
  p_pin text,
  p_appointment_id uuid,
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
  v_appointment_professional_id uuid;
BEGIN
  -- Validar token e PIN
  SELECT spa.user_id, spa.staff_id
  INTO v_user_id, v_staff_id
  FROM staff_portal_access spa
  WHERE spa.token = p_token
    AND crypt(p_pin, spa.pin_hash) = spa.pin_hash
    AND spa.enabled = true;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  -- Verificar que agendamento pertence ao profissional
  SELECT professional_id
  INTO v_appointment_professional_id
  FROM appointments
  WHERE appointments.id = p_appointment_id
    AND appointments.user_id = v_user_id;

  IF v_appointment_professional_id IS NULL THEN
    RAISE EXCEPTION 'Appointment not found';
  END IF;

  IF v_appointment_professional_id != v_staff_id THEN
    RAISE EXCEPTION 'You can only edit your own appointments';
  END IF;

  -- Atualizar agendamento
  UPDATE appointments
  SET
    client_id = p_client_id,
    client_name = p_client_name,
    date = p_date,
    start_time = p_start_time,
    end_time = p_end_time,
    service_id = p_service_id,
    category = p_category,
    service_revenue_price = p_service_revenue_price,
    notes = p_notes,
    updated_at = now()
  WHERE appointments.id = p_appointment_id;

  -- Retornar agendamento atualizado
  RETURN QUERY
  SELECT
    appointments.id,
    appointments.client_name,
    appointments.date,
    appointments.start_time,
    appointments.end_time,
    appointments.category,
    appointments.service_revenue_price,
    appointments.status
  FROM appointments
  WHERE appointments.id = p_appointment_id;
END;
$$;

GRANT EXECUTE ON FUNCTION staff_portal_appointment_update(uuid, text, uuid, uuid, text, date, time, time, uuid, text, numeric, text) TO public;

-- =====================================================
-- 6. Função: Lista de Serviços
-- =====================================================
CREATE OR REPLACE FUNCTION staff_portal_services_list(
  p_token uuid,
  p_pin text
)
RETURNS TABLE(
  id uuid,
  name text,
  category text,
  price numeric,
  duration_minutes integer
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
  v_staff_id uuid;
BEGIN
  -- Validar token e PIN
  SELECT spa.user_id, spa.staff_id
  INTO v_user_id, v_staff_id
  FROM staff_portal_access spa
  WHERE spa.token = p_token
    AND crypt(p_pin, spa.pin_hash) = spa.pin_hash
    AND spa.enabled = true;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  -- Retornar serviços
  RETURN QUERY
  SELECT
    services.id,
    services.name,
    services.category,
    services.price,
    services.duration_minutes
  FROM services
  WHERE services.user_id = v_user_id
  ORDER BY services.category, services.name;
END;
$$;

GRANT EXECUTE ON FUNCTION staff_portal_services_list(uuid, text) TO public;

-- =====================================================
-- 7. Criar índices para performance de busca
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_clients_name_trgm
ON clients USING gin (name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_clients_phone_trgm
ON clients USING gin (phone gin_trgm_ops);

-- =====================================================
-- 8. Recarregar schema cache do PostgREST
-- =====================================================
NOTIFY pgrst, 'reload schema';
