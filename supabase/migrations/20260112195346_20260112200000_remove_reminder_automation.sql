/*
  # Sistema de Lembretes 100% Manual - Remover Automação

  ## Objetivo

  Remover completamente a sincronização automática entre `appointments.requires_confirmation`
  e `reminder_notifications.status`. O sistema agora é 100% manual e controlado pelo profissional.

  ## Fluxo Manual (Simples)

  1. **Aba Agendamentos**: Lista todos os agendamentos dos próximos 7 dias
  2. **Clica "Enviar"**: Cria lembrete (pending) → Abre WhatsApp → Marca como enviado (sent) → Aparece no histórico
  3. **Cliente responde**: Profissional clica "Cliente Confirmou" → Status muda para "confirmed"

  **Nenhuma automação baseada em `requires_confirmation` do agendamento**

  ## Mudanças

  - Remove o trigger `sync_reminder_on_appointment_confirmation`
  - Remove a função `sync_reminder_status_on_appointment_confirmation()`
  - Remove qualquer lógica de sincronização automática

  ## Funções Mantidas (Controle Manual)

  - `get_appointments_eligible_for_reminders` - Lista agendamentos dos próximos 7 dias
  - `create_reminder_for_appointment` - Cria lembrete com status "pending"
  - `mark_reminder_as_sent` - Muda status para "sent" após enviar WhatsApp
  - `mark_reminder_as_confirmed` - Muda status para "confirmed" quando cliente responde

  ## Importante

  O profissional tem controle total sobre cada etapa. Não há surpresas ou comportamentos automáticos.
  O status do lembrete NÃO é afetado por mudanças no campo `requires_confirmation` do agendamento.
*/

-- =====================================================
-- Remover Trigger Automático
-- =====================================================
DROP TRIGGER IF EXISTS sync_reminder_on_appointment_confirmation ON appointments;

-- =====================================================
-- Remover Função de Sincronização Automática
-- =====================================================
DROP FUNCTION IF EXISTS sync_reminder_status_on_appointment_confirmation();

-- =====================================================
-- Comentário Final
-- =====================================================

/*
  Sistema agora é 100% MANUAL:

  - Profissional cria lembrete quando quiser (botão "Enviar")
  - WhatsApp abre automaticamente com mensagem pré-preenchida
  - Profissional envia a mensagem manualmente pelo WhatsApp
  - Status muda para "sent" e aparece no histórico
  - Quando cliente responder, profissional clica "Cliente Confirmou"
  - Status muda para "confirmed"

  Simples, previsível e sem automação.
*/
