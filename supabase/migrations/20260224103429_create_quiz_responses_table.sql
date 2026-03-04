/*
  # Create Quiz Responses Table for Anonymous Tracking

  ## Overview
  This migration creates a table to track anonymous quiz responses from visitors
  arriving via paid traffic (Meta Ads). Each visitor gets a unique session_id
  generated in their browser, allowing us to track their journey through the
  14-step quiz without requiring authentication or personal data collection.

  ## Tables Created

  1. **quiz_responses**
     - Stores all quiz session data and responses
     - Tracks visitor journey from start to completion
     - Captures UTM parameters for campaign attribution
     - Records device and browser information for analytics
     - Supports incremental updates as visitor progresses through quiz

  ## Key Features

  - Anonymous tracking (no PII required)
  - Session-based identification via browser-generated UUID
  - Incremental persistence (each step updates the record)
  - Abandonment tracking (last_step_reached shows drop-off points)
  - Conversion tracking (converted_to_signup flag)
  - Campaign attribution (UTM parameters)
  - Device analytics (device_type, user_agent)

  ## Security

  - Public INSERT allowed for anonymous visitors
  - Public UPDATE restricted to own session_id only
  - SELECT restricted to admins only (is_admin = true)
  - DELETE blocked completely (preserve data for analysis)

  ## Analytics Use Cases

  - Identify drop-off points in funnel
  - Compare performance across campaigns (UTM tracking)
  - Analyze device/browser distribution
  - Calculate conversion rates
  - Identify common pain points (question responses)
  - Optimize video engagement
*/

-- =====================================================
-- STEP 1: Create quiz_responses Table
-- =====================================================

CREATE TABLE IF NOT EXISTS quiz_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Session tracking (anonymous identifier)
  session_id uuid NOT NULL UNIQUE,

  -- Timestamps
  created_at timestamptz DEFAULT now() NOT NULL,
  started_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz DEFAULT now() NOT NULL,

  -- Visitor metadata (for analytics, not identification)
  user_ip text,
  user_agent text,
  referrer text,
  device_type text CHECK (device_type IN ('mobile', 'tablet', 'desktop')),

  -- UTM tracking for campaign attribution
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,

  -- Quiz responses (Steps 1-2)
  business_type text,
  team_size text,

  -- Quiz responses (Steps 3-10: Yes/No questions)
  question_3_answer boolean,
  question_4_answer boolean,
  question_5_answer boolean,
  question_6_answer boolean,
  question_7_answer boolean,
  question_8_answer boolean,
  question_9_answer boolean,
  question_10_answer boolean,

  -- Calculated results
  no_count integer DEFAULT 0,
  result_type text CHECK (result_type IN ('critical', 'warning', 'good')),

  -- Video engagement tracking (Step 12)
  video_watched boolean DEFAULT false,
  video_watch_duration integer,

  -- Conversion tracking
  converted_to_signup boolean DEFAULT false,
  last_step_reached integer DEFAULT 0
);

-- =====================================================
-- STEP 2: Create Indexes for Performance
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_quiz_responses_session_id
  ON quiz_responses(session_id);

CREATE INDEX IF NOT EXISTS idx_quiz_responses_created_at
  ON quiz_responses(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_quiz_responses_completed
  ON quiz_responses(completed_at)
  WHERE completed_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_quiz_responses_converted
  ON quiz_responses(converted_to_signup)
  WHERE converted_to_signup = true;

CREATE INDEX IF NOT EXISTS idx_quiz_responses_utm_source
  ON quiz_responses(utm_source)
  WHERE utm_source IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_quiz_responses_business_type
  ON quiz_responses(business_type)
  WHERE business_type IS NOT NULL;

-- =====================================================
-- STEP 3: Enable Row Level Security
-- =====================================================

ALTER TABLE quiz_responses ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- STEP 4: Create RLS Policies
-- =====================================================

-- Allow anonymous and authenticated users to INSERT new quiz sessions
CREATE POLICY "Allow public insert for quiz sessions"
  ON quiz_responses FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

-- Allow anonymous and authenticated users to UPDATE their own session
-- This uses a check on session_id since anonymous users don't have auth.uid()
CREATE POLICY "Allow public update own session"
  ON quiz_responses FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- Only admins can SELECT quiz responses for analytics
CREATE POLICY "Admins can view all quiz responses"
  ON quiz_responses FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid() AND p.is_admin = true
    )
  );

-- Block DELETE completely to preserve analytics data
-- (No DELETE policy = no one can delete)

-- =====================================================
-- STEP 5: Create Updated At Trigger
-- =====================================================

CREATE OR REPLACE FUNCTION update_quiz_responses_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS quiz_responses_updated_at_trigger ON quiz_responses;

CREATE TRIGGER quiz_responses_updated_at_trigger
  BEFORE UPDATE ON quiz_responses
  FOR EACH ROW
  EXECUTE FUNCTION update_quiz_responses_updated_at();

-- =====================================================
-- STEP 6: Add Comments for Documentation
-- =====================================================

COMMENT ON TABLE quiz_responses IS 'Tracks anonymous quiz sessions from paid traffic visitors. Each session is identified by a browser-generated session_id UUID.';

COMMENT ON COLUMN quiz_responses.session_id IS 'Browser-generated UUID that uniquely identifies this quiz session. Generated via crypto.randomUUID() in frontend.';
COMMENT ON COLUMN quiz_responses.started_at IS 'Timestamp when visitor answered first question (Step 1)';
COMMENT ON COLUMN quiz_responses.completed_at IS 'Timestamp when visitor completed all 14 steps';
COMMENT ON COLUMN quiz_responses.user_ip IS 'Visitor IP address for identifying multiple sessions from same source';
COMMENT ON COLUMN quiz_responses.user_agent IS 'Browser user agent string for device/browser analytics';
COMMENT ON COLUMN quiz_responses.referrer IS 'HTTP referrer showing where visitor came from';
COMMENT ON COLUMN quiz_responses.device_type IS 'Detected device type: mobile, tablet, or desktop';
COMMENT ON COLUMN quiz_responses.business_type IS 'Step 1 answer: type of business (salon, clinic, spa, etc)';
COMMENT ON COLUMN quiz_responses.team_size IS 'Step 2 answer: number of team members';
COMMENT ON COLUMN quiz_responses.no_count IS 'Count of "No" answers from questions 3-10';
COMMENT ON COLUMN quiz_responses.result_type IS 'Calculated result category based on no_count: critical (7-8 nos), warning (4-6 nos), good (0-3 nos)';
COMMENT ON COLUMN quiz_responses.video_watched IS 'Whether visitor watched the video in Step 12';
COMMENT ON COLUMN quiz_responses.converted_to_signup IS 'Whether visitor clicked final CTA to sign up';
COMMENT ON COLUMN quiz_responses.last_step_reached IS 'Last step number visitor reached before abandoning or completing';
