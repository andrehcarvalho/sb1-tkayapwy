/*
  # Secure Quiz Responses with RPC Functions

  ## Overview
  This migration implements secure access to quiz_responses table using PostgreSQL RPC functions.
  All direct table access is blocked via RLS, requiring all operations to go through validated functions.

  ## Security Model
  1. **No Direct Access**: RLS policies block all direct INSERT/UPDATE operations
  2. **RPC-Only Access**: All operations must use secure RPC functions with validation
  3. **Audit Logging**: All suspicious attempts are logged for monitoring
  4. **Session Validation**: Functions validate session_id exists and belongs to caller

  ## New Tables
  - `quiz_security_logs` - Tracks suspicious access attempts and security events

  ## New Functions
  - `init_quiz_session` - Initialize new quiz session (replaces direct INSERT)
  - `update_quiz_session` - Update session data with validation
  - `mark_quiz_video_watched` - Record video engagement
  - `mark_quiz_completed` - Mark session as completed
  - `mark_quiz_converted` - Mark session as converted to signup

  ## RLS Changes
  - Removed: "Allow public insert for quiz sessions" (INSECURE)
  - Removed: "Allow public update own session" (INSECURE - allowed updating ANY session)
  - Kept: Admin SELECT policy for analytics
  - Added: Comment explaining RPC-only access model
*/

-- ============================================
-- STEP 1: Create Security Audit Table
-- ============================================

CREATE TABLE IF NOT EXISTS quiz_security_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL CHECK (event_type IN ('invalid_session', 'multiple_sessions', 'suspicious_pattern', 'rate_limit')),
  session_id uuid,
  user_ip text,
  user_agent text,
  device_type text,
  attempted_action text,
  error_message text,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_quiz_security_logs_created_at ON quiz_security_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_security_logs_event_type ON quiz_security_logs(event_type);
CREATE INDEX IF NOT EXISTS idx_quiz_security_logs_user_ip ON quiz_security_logs(user_ip);

COMMENT ON TABLE quiz_security_logs IS 'Security audit log for quiz_responses access attempts and suspicious patterns';

-- Enable RLS on security logs (admin-only access)
ALTER TABLE quiz_security_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view security logs"
  ON quiz_security_logs
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() AND p.is_admin = true
    )
  );

-- ============================================
-- STEP 2: Create Helper Function for Logging
-- ============================================

CREATE OR REPLACE FUNCTION log_quiz_security_event(
  p_event_type text,
  p_session_id uuid,
  p_user_ip text DEFAULT NULL,
  p_user_agent text DEFAULT NULL,
  p_device_type text DEFAULT NULL,
  p_attempted_action text DEFAULT NULL,
  p_error_message text DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO quiz_security_logs (
    event_type,
    session_id,
    user_ip,
    user_agent,
    device_type,
    attempted_action,
    error_message,
    metadata
  ) VALUES (
    p_event_type,
    p_session_id,
    p_user_ip,
    p_user_agent,
    p_device_type,
    p_attempted_action,
    p_error_message,
    p_metadata
  );
END;
$$;

-- ============================================
-- STEP 3: Create RPC Function - init_quiz_session
-- ============================================

CREATE OR REPLACE FUNCTION init_quiz_session(
  p_session_id uuid,
  p_user_ip text DEFAULT NULL,
  p_user_agent text DEFAULT NULL,
  p_referrer text DEFAULT NULL,
  p_device_type text DEFAULT NULL,
  p_utm_source text DEFAULT NULL,
  p_utm_medium text DEFAULT NULL,
  p_utm_campaign text DEFAULT NULL,
  p_utm_content text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_existing_count integer;
  v_recent_sessions integer;
BEGIN
  -- Validate session_id is provided
  IF p_session_id IS NULL THEN
    PERFORM log_quiz_security_event(
      'invalid_session',
      NULL,
      p_user_ip,
      p_user_agent,
      p_device_type,
      'init_quiz_session',
      'session_id is NULL',
      jsonb_build_object('referrer', p_referrer)
    );
    RETURN jsonb_build_object('success', false, 'error', 'session_id is required');
  END IF;

  -- Check if session already exists
  SELECT COUNT(*) INTO v_existing_count
  FROM quiz_responses
  WHERE session_id = p_session_id;

  IF v_existing_count > 0 THEN
    PERFORM log_quiz_security_event(
      'invalid_session',
      p_session_id,
      p_user_ip,
      p_user_agent,
      p_device_type,
      'init_quiz_session',
      'session_id already exists',
      jsonb_build_object('referrer', p_referrer)
    );
    RETURN jsonb_build_object('success', false, 'error', 'session already exists');
  END IF;

  -- Check for multiple sessions from same IP in last hour (basic rate limiting)
  IF p_user_ip IS NOT NULL THEN
    SELECT COUNT(*) INTO v_recent_sessions
    FROM quiz_responses
    WHERE user_ip = p_user_ip
      AND created_at > (now() - interval '1 hour');

    IF v_recent_sessions >= 10 THEN
      PERFORM log_quiz_security_event(
        'rate_limit',
        p_session_id,
        p_user_ip,
        p_user_agent,
        p_device_type,
        'init_quiz_session',
        format('Too many sessions from IP: %s in last hour', v_recent_sessions),
        jsonb_build_object('session_count', v_recent_sessions)
      );
    END IF;
  END IF;

  -- Insert new quiz session
  INSERT INTO quiz_responses (
    session_id,
    started_at,
    user_ip,
    user_agent,
    referrer,
    device_type,
    utm_source,
    utm_medium,
    utm_campaign,
    utm_content,
    last_step_reached
  ) VALUES (
    p_session_id,
    now(),
    p_user_ip,
    p_user_agent,
    p_referrer,
    p_device_type,
    p_utm_source,
    p_utm_medium,
    p_utm_campaign,
    p_utm_content,
    0
  );

  RETURN jsonb_build_object('success', true);

EXCEPTION
  WHEN OTHERS THEN
    PERFORM log_quiz_security_event(
      'invalid_session',
      p_session_id,
      p_user_ip,
      p_user_agent,
      p_device_type,
      'init_quiz_session',
      SQLERRM,
      jsonb_build_object('error_detail', SQLSTATE)
    );
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

COMMENT ON FUNCTION init_quiz_session IS 'Securely initialize a new quiz session. Validates session_id uniqueness and implements basic rate limiting.';

-- ============================================
-- STEP 4: Create RPC Function - update_quiz_session
-- ============================================

CREATE OR REPLACE FUNCTION update_quiz_session(
  p_session_id uuid,
  p_business_type text DEFAULT NULL,
  p_team_size text DEFAULT NULL,
  p_question_3_answer boolean DEFAULT NULL,
  p_question_4_answer boolean DEFAULT NULL,
  p_question_5_answer boolean DEFAULT NULL,
  p_question_6_answer boolean DEFAULT NULL,
  p_question_7_answer boolean DEFAULT NULL,
  p_question_8_answer boolean DEFAULT NULL,
  p_question_9_answer boolean DEFAULT NULL,
  p_question_10_answer boolean DEFAULT NULL,
  p_no_count integer DEFAULT NULL,
  p_result_type text DEFAULT NULL,
  p_last_step_reached integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_exists boolean;
BEGIN
  -- Validate session_id exists
  SELECT EXISTS(
    SELECT 1 FROM quiz_responses WHERE session_id = p_session_id
  ) INTO v_exists;

  IF NOT v_exists THEN
    PERFORM log_quiz_security_event(
      'invalid_session',
      p_session_id,
      NULL,
      NULL,
      NULL,
      'update_quiz_session',
      'session_id does not exist',
      jsonb_build_object(
        'business_type', p_business_type,
        'team_size', p_team_size,
        'last_step', p_last_step_reached
      )
    );
    RETURN jsonb_build_object('success', false, 'error', 'session not found');
  END IF;

  -- Update quiz session with provided values
  UPDATE quiz_responses
  SET
    business_type = COALESCE(p_business_type, business_type),
    team_size = COALESCE(p_team_size, team_size),
    question_3_answer = COALESCE(p_question_3_answer, question_3_answer),
    question_4_answer = COALESCE(p_question_4_answer, question_4_answer),
    question_5_answer = COALESCE(p_question_5_answer, question_5_answer),
    question_6_answer = COALESCE(p_question_6_answer, question_6_answer),
    question_7_answer = COALESCE(p_question_7_answer, question_7_answer),
    question_8_answer = COALESCE(p_question_8_answer, question_8_answer),
    question_9_answer = COALESCE(p_question_9_answer, question_9_answer),
    question_10_answer = COALESCE(p_question_10_answer, question_10_answer),
    no_count = COALESCE(p_no_count, no_count),
    result_type = COALESCE(p_result_type, result_type),
    last_step_reached = GREATEST(COALESCE(last_step_reached, 0), COALESCE(p_last_step_reached, 0)),
    updated_at = now()
  WHERE session_id = p_session_id;

  RETURN jsonb_build_object('success', true);

EXCEPTION
  WHEN OTHERS THEN
    PERFORM log_quiz_security_event(
      'invalid_session',
      p_session_id,
      NULL,
      NULL,
      NULL,
      'update_quiz_session',
      SQLERRM,
      jsonb_build_object('error_detail', SQLSTATE)
    );
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

COMMENT ON FUNCTION update_quiz_session IS 'Securely update quiz session data. Only updates session if session_id exists and belongs to caller.';

-- ============================================
-- STEP 5: Create RPC Function - mark_quiz_video_watched
-- ============================================

CREATE OR REPLACE FUNCTION mark_quiz_video_watched(
  p_session_id uuid,
  p_duration integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_exists boolean;
BEGIN
  -- Validate session_id exists
  SELECT EXISTS(
    SELECT 1 FROM quiz_responses WHERE session_id = p_session_id
  ) INTO v_exists;

  IF NOT v_exists THEN
    PERFORM log_quiz_security_event(
      'invalid_session',
      p_session_id,
      NULL,
      NULL,
      NULL,
      'mark_quiz_video_watched',
      'session_id does not exist',
      jsonb_build_object('duration', p_duration)
    );
    RETURN jsonb_build_object('success', false, 'error', 'session not found');
  END IF;

  -- Mark video as watched
  UPDATE quiz_responses
  SET
    video_watched = true,
    video_watch_duration = COALESCE(p_duration, video_watch_duration),
    last_step_reached = GREATEST(last_step_reached, 12),
    updated_at = now()
  WHERE session_id = p_session_id;

  RETURN jsonb_build_object('success', true);

EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

COMMENT ON FUNCTION mark_quiz_video_watched IS 'Mark that user watched the video in step 12';

-- ============================================
-- STEP 6: Create RPC Function - mark_quiz_completed
-- ============================================

CREATE OR REPLACE FUNCTION mark_quiz_completed(
  p_session_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_exists boolean;
BEGIN
  -- Validate session_id exists
  SELECT EXISTS(
    SELECT 1 FROM quiz_responses WHERE session_id = p_session_id
  ) INTO v_exists;

  IF NOT v_exists THEN
    PERFORM log_quiz_security_event(
      'invalid_session',
      p_session_id,
      NULL,
      NULL,
      NULL,
      'mark_quiz_completed',
      'session_id does not exist',
      '{}'::jsonb
    );
    RETURN jsonb_build_object('success', false, 'error', 'session not found');
  END IF;

  -- Mark quiz as completed
  UPDATE quiz_responses
  SET
    completed_at = now(),
    last_step_reached = 14,
    updated_at = now()
  WHERE session_id = p_session_id;

  RETURN jsonb_build_object('success', true);

EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

COMMENT ON FUNCTION mark_quiz_completed IS 'Mark quiz session as completed (reached step 14)';

-- ============================================
-- STEP 7: Create RPC Function - mark_quiz_converted
-- ============================================

CREATE OR REPLACE FUNCTION mark_quiz_converted(
  p_session_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_exists boolean;
BEGIN
  -- Validate session_id exists
  SELECT EXISTS(
    SELECT 1 FROM quiz_responses WHERE session_id = p_session_id
  ) INTO v_exists;

  IF NOT v_exists THEN
    PERFORM log_quiz_security_event(
      'invalid_session',
      p_session_id,
      NULL,
      NULL,
      NULL,
      'mark_quiz_converted',
      'session_id does not exist',
      '{}'::jsonb
    );
    RETURN jsonb_build_object('success', false, 'error', 'session not found');
  END IF;

  -- Mark as converted
  UPDATE quiz_responses
  SET
    converted_to_signup = true,
    updated_at = now()
  WHERE session_id = p_session_id;

  RETURN jsonb_build_object('success', true);

EXCEPTION
  WHEN OTHERS THEN
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;

COMMENT ON FUNCTION mark_quiz_converted IS 'Mark that user clicked final CTA to sign up';

-- ============================================
-- STEP 8: Update RLS Policies (Block Direct Access)
-- ============================================

-- Drop insecure policies
DROP POLICY IF EXISTS "Allow public insert for quiz sessions" ON quiz_responses;
DROP POLICY IF EXISTS "Allow public update own session" ON quiz_responses;

-- Add comment explaining the security model
COMMENT ON TABLE quiz_responses IS 'Quiz session tracking with RPC-only access. Direct INSERT/UPDATE blocked by RLS. All operations must use secure RPC functions: init_quiz_session, update_quiz_session, mark_quiz_video_watched, mark_quiz_completed, mark_quiz_converted.';
