/*
  # Sistema de Lembretes via WhatsApp
  
  1. Nova Tabela
    - `reminder_notifications`
      - `id` (uuid, primary key) - Identificador único
      - `appointment_id` (uuid, foreign key) - Referência ao agendamento
      - `user_id` (uuid, foreign key) - Proprietário do salão
      - `client_phone` (text) - Telefone do cliente para envio
      - `client_phone_country` (text) - País do telefone (BR, US, etc)
      - `status` (text) - Status do lembrete (pending, sent, confirmed, failed)
      - `reminder_type` (text) - Tipo do lembrete (24h_before, 3h_before, manual)
      - `scheduled_for` (timestamptz) - Data/hora agendada para envio
      - `sent_at` (timestamptz) - Data/hora do envio efetivo
      - `confirmed_at` (timestamptz) - Data/hora da confirmação do cliente
      - `message_text` (text) - Texto da mensagem enviada
      - `error_message` (text) - Mensagem de erro (se houver)
      - `created_at` (timestamptz) - Data de criação
      - `updated_at` (timestamptz) - Data de atualização
  
  2. Security
    - Enable RLS on `reminder_notifications`
    - Add policies for authenticated users to manage their own reminders
    
  3. Indexes
    - Index on appointment_id for fast lookups
    - Index on user_id and status for filtering
    - Index on scheduled_for for background job processing
    
  4. Important Notes
    - Lembrete é uma notificação ADICIONAL ao fluxo existente
    - Não modifica tabelas existentes (appointments, clients)
    - Telefone armazenado aqui para histórico, mesmo se cliente mudar número
    - Sistema pode ser removido sem impacto em outras features
*/

-- =====================================================
-- REMINDER NOTIFICATIONS TABLE
-- =====================================================
CREATE TABLE IF NOT EXISTS reminder_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  client_phone text NOT NULL,
  client_phone_country text DEFAULT 'BR',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'confirmed', 'failed', 'cancelled')),
  reminder_type text NOT NULL DEFAULT 'manual' CHECK (reminder_type IN ('24h_before', '3h_before', 'manual')),
  scheduled_for timestamptz NOT NULL,
  sent_at timestamptz,
  confirmed_at timestamptz,
  message_text text,
  error_message text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- =====================================================
-- INDEXES FOR PERFORMANCE
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_reminder_notifications_appointment 
  ON reminder_notifications(appointment_id);

CREATE INDEX IF NOT EXISTS idx_reminder_notifications_user_status 
  ON reminder_notifications(user_id, status);

CREATE INDEX IF NOT EXISTS idx_reminder_notifications_scheduled 
  ON reminder_notifications(scheduled_for) 
  WHERE status = 'pending';

-- =====================================================
-- ROW LEVEL SECURITY
-- =====================================================
ALTER TABLE reminder_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own reminder notifications"
  ON reminder_notifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own reminder notifications"
  ON reminder_notifications FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own reminder notifications"
  ON reminder_notifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own reminder notifications"
  ON reminder_notifications FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- =====================================================
-- TRIGGER FOR UPDATED_AT
-- =====================================================
CREATE OR REPLACE FUNCTION update_reminder_notifications_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_reminder_notifications_updated_at_trigger
  BEFORE UPDATE ON reminder_notifications
  FOR EACH ROW
  EXECUTE FUNCTION update_reminder_notifications_updated_at();
