/*
  # Fix Staff Portal Services List Function

  Updates the staff_portal_services_list function to correctly return all services
  for the authenticated staff member's business.

  1. Changes
    - Ensures function returns ALL services from the business
    - Maintains proper token and PIN validation
    - Orders services by category and name for better UX

  2. Security
    - Validates staff portal access token
    - Validates PIN
    - Only returns services from the authenticated user's business

  3. Important Notes
    - Currently returns ALL services from the business as there is no staff-service relationship table
    - This assumes all staff members can perform all services
    - Future enhancement: Add staff_services junction table to control which services each staff member can perform
*/

-- Drop and recreate the function to ensure it's correct
DROP FUNCTION IF EXISTS staff_portal_services_list(uuid, text);

-- Function to list services for staff portal
CREATE OR REPLACE FUNCTION staff_portal_services_list(
  p_token uuid,
  p_pin text
)
RETURNS TABLE(
  id uuid,
  name text,
  category text,
  duration_minutes integer,
  price numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
  v_staff_id uuid;
BEGIN
  -- Validate token and PIN, get user_id and staff_id
  SELECT spa.user_id, spa.staff_id
  INTO v_user_id, v_staff_id
  FROM staff_portal_access spa
  WHERE spa.access_token = p_token
    AND spa.pin = p_pin
    AND spa.is_active = true;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Invalid token or PIN';
  END IF;

  -- Return ALL active services for this business
  -- NOTE: Currently there is no staff-service relationship, so all services are shown
  -- Future improvement: Filter by staff_services table when implemented
  RETURN QUERY
  SELECT
    s.id,
    s.name,
    s.category,
    s.duration_minutes,
    s.price
  FROM services s
  WHERE s.user_id = v_user_id
  ORDER BY s.category, s.name;
END;
$$;