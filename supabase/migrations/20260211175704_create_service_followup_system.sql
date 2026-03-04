/*
  # Service Follow-up Rules System

  1. New Tables
    - `service_followup_rules`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `category` (text) - Service category for the rule
      - `service_name` (text, nullable) - Specific service name, NULL means all services in category
      - `followup_days` (integer) - Days after last service to trigger follow-up
      - `is_active` (boolean) - Whether rule is currently active
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Functions
    - `get_clients_needing_followup(p_user_id uuid)`
      Returns clients who need follow-up based on active rules
      
  3. Security
    - Enable RLS on `service_followup_rules` table
    - Add policies for authenticated users to manage their own rules
*/

-- Create service_followup_rules table
CREATE TABLE IF NOT EXISTS service_followup_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) NOT NULL,
  category text NOT NULL,
  service_name text,
  followup_days integer NOT NULL CHECK (followup_days > 0 AND followup_days <= 365),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE service_followup_rules ENABLE ROW LEVEL SECURITY;

-- Policies for service_followup_rules
CREATE POLICY "Users can view own followup rules"
  ON service_followup_rules
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own followup rules"
  ON service_followup_rules
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own followup rules"
  ON service_followup_rules
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own followup rules"
  ON service_followup_rules
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_followup_rules_user_active 
  ON service_followup_rules(user_id, is_active);

-- Function to get clients needing follow-up
CREATE OR REPLACE FUNCTION get_clients_needing_followup(p_user_id uuid)
RETURNS TABLE (
  client_id uuid,
  client_name text,
  client_phone text,
  client_phone_country text,
  last_service_name text,
  last_service_category text,
  last_appointment_date date,
  days_since_service integer,
  followup_rule_id uuid,
  followup_days_configured integer,
  last_appointment_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH active_rules AS (
    -- Get all active followup rules for this user
    SELECT 
      sfr.id as rule_id,
      sfr.category,
      sfr.service_name,
      sfr.followup_days
    FROM service_followup_rules sfr
    WHERE sfr.user_id = p_user_id
      AND sfr.is_active = true
  ),
  last_appointments AS (
    -- Get the most recent appointment for each client
    SELECT DISTINCT ON (a.client_id)
      a.id as appointment_id,
      a.client_id,
      a.date as appointment_date,
      a.category,
      COALESCE(
        (SELECT as2.service_name 
         FROM appointment_services as2 
         WHERE as2.appointment_id = a.id 
         ORDER BY as2.position 
         LIMIT 1),
        a.client_name
      ) as service_name
    FROM appointments a
    WHERE a.user_id = p_user_id
      AND a.client_id IS NOT NULL
      AND a.status IN ('finalizado', 'confirmado')
      AND a.date < CURRENT_DATE
    ORDER BY a.client_id, a.date DESC, a.start_time DESC
  ),
  matched_rules AS (
    -- Match appointments with rules
    SELECT 
      la.client_id,
      la.appointment_id,
      la.appointment_date,
      la.category,
      la.service_name,
      ar.rule_id,
      ar.followup_days,
      CURRENT_DATE - la.appointment_date as days_since,
      -- Prioritize specific service rules over category rules
      CASE 
        WHEN ar.service_name IS NOT NULL THEN 1
        ELSE 2
      END as priority
    FROM last_appointments la
    JOIN active_rules ar ON (
      ar.category = la.category AND
      (ar.service_name IS NULL OR ar.service_name = la.service_name)
    )
    WHERE CURRENT_DATE - la.appointment_date >= ar.followup_days
  ),
  prioritized_matches AS (
    -- Keep only highest priority match per client
    SELECT DISTINCT ON (client_id)
      client_id,
      appointment_id,
      appointment_date,
      category,
      service_name,
      rule_id,
      followup_days,
      days_since
    FROM matched_rules
    ORDER BY client_id, priority ASC, days_since DESC
  ),
  recent_followups AS (
    -- Check for recent follow-ups to avoid spam
    SELECT DISTINCT sah.metadata->>'client_id' as client_id
    FROM smart_actions_history sah
    WHERE sah.user_id = p_user_id
      AND sah.action_type = 'service_followup'
      AND sah.completed_at > CURRENT_TIMESTAMP - INTERVAL '7 days'
  )
  -- Final result
  SELECT 
    pm.client_id,
    c.name as client_name,
    c.phone as client_phone,
    COALESCE(c.phone_country, 'BR') as client_phone_country,
    pm.service_name as last_service_name,
    pm.category as last_service_category,
    pm.appointment_date as last_appointment_date,
    pm.days_since as days_since_service,
    pm.rule_id as followup_rule_id,
    pm.followup_days as followup_days_configured,
    pm.appointment_id as last_appointment_id
  FROM prioritized_matches pm
  JOIN clients c ON c.id = pm.client_id
  LEFT JOIN recent_followups rf ON rf.client_id::uuid = pm.client_id
  WHERE rf.client_id IS NULL  -- Exclude clients contacted in last 7 days
  ORDER BY pm.days_since DESC, c.name;
END;
$$;

-- Insert default templates for service follow-ups (if not exists)
INSERT INTO smart_actions_templates (action_type, template_name, message_template, is_system)
VALUES 
  ('service_followup', 'Coloração - Retoque', 'Oi [NOME]! 🎨 Já faz [DIAS] dias desde sua última coloração. Que tal agendar um retoque? Estou com horários disponíveis essa semana! 💇‍♀️', true),
  ('service_followup', 'Corte - Manutenção', 'Oi [NOME]! ✂️ Notei que já faz [DIAS] dias desde seu último corte. Vamos manter o visual em dia? Tenho horários livres! 😊', true),
  ('service_followup', 'Sobrancelha - Manutenção', 'Oi [NOME]! Suas sobrancelhas estão pedindo uma manutenção! 😉 Já faz [DIAS] dias. Vamos agendar? 💖', true),
  ('service_followup', 'Manicure - Retorno', 'Oi [NOME]! 💅 Suas unhas estão pedindo um carinho! Já faz [DIAS] dias. Que tal passar aqui essa semana?', true),
  ('service_followup', 'Barba - Manutenção', 'E aí [NOME]! 🧔 Já faz [DIAS] dias desde a última barba. Hora de dar aquele trato! Bora agendar? ✂️', true),
  ('service_followup', 'Genérico - Retorno', 'Oi [NOME]! 😊 Sentimos sua falta por aqui! Já faz [DIAS] dias desde sua última visita em [SERVICO]. Vamos agendar seu retorno? 💖', true)
ON CONFLICT DO NOTHING;

-- Create trigger to update updated_at
CREATE OR REPLACE FUNCTION update_followup_rules_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_followup_rules_updated_at ON service_followup_rules;

CREATE TRIGGER trigger_update_followup_rules_updated_at
  BEFORE UPDATE ON service_followup_rules
  FOR EACH ROW
  EXECUTE FUNCTION update_followup_rules_updated_at();