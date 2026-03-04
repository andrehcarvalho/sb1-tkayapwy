/*
  # Fix Admin Users Function Permissions

  1. Problem
    - The `get_admin_users()` function cannot access `admin_users_view`
    - Even though the function is SECURITY DEFINER, it needs permission to query the view
    - This causes the admin page to show no users

  2. Solution
    - Grant SELECT permission on `admin_users_view` to postgres (function owner)
    - This allows the function to access the view internally
    - Users still cannot access the view directly (security maintained)
    - Only admins can call the function successfully

  3. Security
    - View remains inaccessible to regular users
    - Function validates caller is admin before returning data
    - If not admin, function returns empty result set
*/

-- Grant SELECT on admin_users_view to postgres (function owner)
-- This allows the SECURITY DEFINER function to access the view
GRANT SELECT ON admin_users_view TO postgres;

-- Verify the function works by checking its definition
-- (no changes needed to the function itself)
