/*
  # Simplificação do Sistema de Lembretes para Fluxo Manual

  IMPORTANTE: Execute este SQL no Supabase SQL Editor

  1. Mudanças na Tabela reminder_notifications
    - Remove campo `reminder_type` (não necessário no fluxo manual)
    - Remove campo `scheduled_for` (sem agendamento automático)
    - Simplifica enum de status para apenas: pending, sent, confirmed
    - Remove valores 'failed' e 'cancelled' do enum
    - Remove índice idx_reminder_notifications_scheduled (não mais necessário)

  2. Propósito
    - Simplificar estrutura para fluxo 100% manual via WhatsApp Web
    - Remover complexidade desnecessária
    - Manter apenas o essencial para o fluxo: criar -> enviar -> confirmar
*/

-- =====================================================
-- REMOVER ÍNDICE DESNECESSÁRIO
-- =====================================================
DROP INDEX IF EXISTS idx_reminder_notifications_scheduled;

-- =====================================================
-- SIMPLIFICAR ESTRUTURA DA TABELA
-- =====================================================

-- Remover coluna reminder_type
ALTER TABLE reminder_notifications
  DROP COLUMN IF EXISTS reminder_type;

-- Remover coluna scheduled_for
ALTER TABLE reminder_notifications
  DROP COLUMN IF EXISTS scheduled_for;

-- Remover coluna error_message (sem integração = sem erros automáticos)
ALTER TABLE reminder_notifications
  DROP COLUMN IF EXISTS error_message;

-- =====================================================
-- ATUALIZAR CONSTRAINT DE STATUS
-- =====================================================

-- Primeiro, atualizar registros existentes com status 'failed' ou 'cancelled'
UPDATE reminder_notifications
SET status = 'pending'
WHERE status IN ('failed', 'cancelled');

-- Remover constraint antiga
ALTER TABLE reminder_notifications
  DROP CONSTRAINT IF EXISTS reminder_notifications_status_check;

-- Adicionar constraint nova (apenas 3 estados)
ALTER TABLE reminder_notifications
  ADD CONSTRAINT reminder_notifications_status_check
  CHECK (status IN ('pending', 'sent', 'confirmed'));
