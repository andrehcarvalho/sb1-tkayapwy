/*
  # Create Smart Actions Tables

  ## Overview
  Creates tables to store intelligent actions and their history for agenda optimization.
  
  ## New Tables
  
  ### `smart_actions`
  Stores currently active/pending intelligent actions
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users)
  - `action_type` (text) - Type of action (empty_slot_today, empty_slot_tomorrow, etc.)
  - `category` (text) - Category (agenda, clients, products, financial)
  - `priority_score` (integer) - Calculated priority (0-100)
  - `title` (text) - Action title
  - `description` (text) - Detailed description
  - `metadata` (jsonb) - Flexible data (professional_id, slot_time, client_suggestions, etc.)
  - `status` (text) - pending, completed, ignored, expired
  - `potential_revenue` (numeric) - Estimated revenue if action succeeds
  - `expires_at` (timestamptz) - When action becomes irrelevant
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### `smart_actions_history`
  Stores completed/processed actions for learning and reporting
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users)
  - `action_id` (uuid, references smart_actions)
  - `action_type` (text)
  - `category` (text)
  - `result` (text) - converted, ignored, expired, failed
  - `notes` (text) - User notes about the action
  - `actual_revenue` (numeric) - Real revenue generated
  - `metadata` (jsonb) - Original action metadata
  - `completed_at` (timestamptz)
  - `created_at` (timestamptz)

  ### `smart_actions_templates`
  Stores WhatsApp message templates for each action type
  - `id` (uuid, primary key)
  - `user_id` (uuid, references auth.users, nullable for system templates)
  - `action_type` (text)
  - `template_name` (text)
  - `message_template` (text) - Message with placeholders like {client_name}, {time}, {service}
  - `is_system` (boolean) - System default or user custom
  - `usage_count` (integer) - How many times used
  - `success_rate` (numeric) - Conversion rate for this template
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ## Security
  - Enable RLS on all tables
  - Users can only access their own actions
  - System templates (is_system=true) are readable by all authenticated users

  ## Indexes
  - Index on user_id + status for fast pending actions queries
  - Index on expires_at for cleanup tasks
  - Index on action_type for filtering
  - Index on priority_score for sorting
*/

-- Create smart_actions table
CREATE TABLE IF NOT EXISTS smart_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  action_type text NOT NULL,
  category text NOT NULL CHECK (category IN ('agenda', 'clients', 'products', 'financial')),
  priority_score integer NOT NULL DEFAULT 50 CHECK (priority_score >= 0 AND priority_score <= 100),
  title text NOT NULL,
  description text,
  metadata jsonb DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'ignored', 'expired')),
  potential_revenue numeric(10, 2) DEFAULT 0,
  expires_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create smart_actions_history table
CREATE TABLE IF NOT EXISTS smart_actions_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  action_id uuid,
  action_type text NOT NULL,
  category text NOT NULL,
  result text NOT NULL CHECK (result IN ('converted', 'ignored', 'expired', 'failed')),
  notes text,
  actual_revenue numeric(10, 2) DEFAULT 0,
  metadata jsonb DEFAULT '{}'::jsonb,
  completed_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

-- Create smart_actions_templates table
CREATE TABLE IF NOT EXISTS smart_actions_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  action_type text NOT NULL,
  template_name text NOT NULL,
  message_template text NOT NULL,
  is_system boolean DEFAULT false,
  usage_count integer DEFAULT 0,
  success_rate numeric(5, 2) DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_smart_actions_user_status ON smart_actions(user_id, status);
CREATE INDEX IF NOT EXISTS idx_smart_actions_expires ON smart_actions(expires_at);
CREATE INDEX IF NOT EXISTS idx_smart_actions_type ON smart_actions(action_type);
CREATE INDEX IF NOT EXISTS idx_smart_actions_priority ON smart_actions(priority_score DESC);
CREATE INDEX IF NOT EXISTS idx_smart_actions_category ON smart_actions(category);

CREATE INDEX IF NOT EXISTS idx_smart_actions_history_user ON smart_actions_history(user_id);
CREATE INDEX IF NOT EXISTS idx_smart_actions_history_completed ON smart_actions_history(completed_at);
CREATE INDEX IF NOT EXISTS idx_smart_actions_history_type ON smart_actions_history(action_type);

CREATE INDEX IF NOT EXISTS idx_smart_actions_templates_user ON smart_actions_templates(user_id);
CREATE INDEX IF NOT EXISTS idx_smart_actions_templates_type ON smart_actions_templates(action_type);
CREATE INDEX IF NOT EXISTS idx_smart_actions_templates_system ON smart_actions_templates(is_system);

-- Enable Row Level Security
ALTER TABLE smart_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE smart_actions_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE smart_actions_templates ENABLE ROW LEVEL SECURITY;

-- RLS Policies for smart_actions
CREATE POLICY "Users can view own smart actions"
  ON smart_actions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own smart actions"
  ON smart_actions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own smart actions"
  ON smart_actions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own smart actions"
  ON smart_actions FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for smart_actions_history
CREATE POLICY "Users can view own actions history"
  ON smart_actions_history FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own actions history"
  ON smart_actions_history FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own actions history"
  ON smart_actions_history FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- RLS Policies for smart_actions_templates
CREATE POLICY "Users can view own and system templates"
  ON smart_actions_templates FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR is_system = true);

CREATE POLICY "Users can insert own templates"
  ON smart_actions_templates FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id AND is_system = false);

CREATE POLICY "Users can update own templates"
  ON smart_actions_templates FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND is_system = false)
  WITH CHECK (auth.uid() = user_id AND is_system = false);

CREATE POLICY "Users can delete own templates"
  ON smart_actions_templates FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id AND is_system = false);

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_smart_actions_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_smart_actions_updated_at
  BEFORE UPDATE ON smart_actions
  FOR EACH ROW
  EXECUTE FUNCTION update_smart_actions_updated_at();

CREATE TRIGGER update_smart_actions_templates_updated_at
  BEFORE UPDATE ON smart_actions_templates
  FOR EACH ROW
  EXECUTE FUNCTION update_smart_actions_updated_at();

-- Insert default system templates
INSERT INTO smart_actions_templates (user_id, action_type, template_name, message_template, is_system) VALUES
  (NULL, 'empty_slot_today', 'Horário Disponível Hoje', 'Oi {client_name}! Temos um horário disponível hoje às {time}. Quer aproveitar para fazer {service}? 😊', true),
  (NULL, 'empty_slot_tomorrow', 'Horário Disponível Amanhã', 'Olá {client_name}! Tenho um horário livre amanhã às {time}. Que tal agendar {service}? 💅', true),
  (NULL, 'empty_slot_week', 'Horário na Semana', 'Oi {client_name}! Vi que você não tem agendamento esta semana. Tenho horários em {available_days}. Quer agendar? 😊', true),
  (NULL, 'inactive_client', 'Cliente Inativo', 'Oi {client_name}! Sentimos sua falta! 💜 Que tal marcar um horário? Temos novidades! 😊', true),
  (NULL, 'birthday_promotion', 'Promoção Aniversário', 'Parabéns {client_name}! 🎉 Temos um presente especial para você. Quer agendar? 💝', true),
  (NULL, 'professional_empty_day', 'Dia Vazio', 'Oi {client_name}! {professional_name} está com horários disponíveis {day}. Aproveite! 😊', true)
ON CONFLICT DO NOTHING;
