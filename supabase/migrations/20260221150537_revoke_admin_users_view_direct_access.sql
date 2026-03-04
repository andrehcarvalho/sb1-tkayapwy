/*
  # Revoke Direct Access to admin_users_view
  
  1. Security Enhancement
    - Removes direct SELECT access from `admin_users_view` for anon and authenticated roles
    - Forces all access to go through the `get_admin_users()` function
    - Maintains postgres role access (required for SECURITY DEFINER function)
  
  2. Changes
    - REVOKE SELECT on admin_users_view from anon
    - REVOKE SELECT on admin_users_view from authenticated
    - REVOKE SELECT on admin_users_view from PUBLIC
    - GRANT SELECT on admin_users_view to postgres (explicit)
    - GRANT EXECUTE on get_admin_users() to authenticated
  
  3. Security
    - Users can no longer query admin_users_view directly
    - Only the secure function get_admin_users() can access the view
    - Function validates admin status before returning data
    - No application code changes required
  
  4. Important Notes
    - This migration does NOT affect normal application functionality
    - The Admin Users page already uses get_admin_users() function
    - Zero downtime expected
    - Increases security by preventing unauthorized direct access
*/

-- Remove all direct access from public roles
REVOKE ALL ON admin_users_view FROM anon;
REVOKE ALL ON admin_users_view FROM authenticated;
REVOKE ALL ON admin_users_view FROM PUBLIC;

-- Grant access only to postgres role (needed for SECURITY DEFINER function)
GRANT SELECT ON admin_users_view TO postgres;

-- Ensure the secure function is executable by authenticated users
GRANT EXECUTE ON FUNCTION get_admin_users() TO authenticated;

-- Add documentation comment
COMMENT ON VIEW admin_users_view IS 
'Admin view containing sensitive user data including emails, login info, and subscription details. 
SECURITY: Direct access is BLOCKED for all public roles. 
Access ONLY through get_admin_users() function which validates admin status via admin_accounts table.';