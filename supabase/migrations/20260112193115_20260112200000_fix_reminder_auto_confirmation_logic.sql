/*
  # Correção Definitiva da Lógica de Auto-Confirmação de Lembretes

  ## Problema Identificado

  A migration 20260112185513 executou um UPDATE retroativo que marcou TODOS os lembretes
  de agendamentos confirmados como "confirmed", independentemente de QUANDO o lembrete
  foi criado em relação à confirmação do agendamento.

  Isso causou o seguinte comportamento incorreto:
  - Lembrete criado DEPOIS que o agendamento já estava confirmado → foi marcado como "confirmed" automaticamente
  - Resultado: botão "Enviar" desabilitado incorretamente
  - Expectativa: lembrete deveria seguir fluxo manual (pending → sent → confirmed)

  ## Comportamento Correto

  Existem dois fluxos distintos de confirmação:

  ### Fluxo 1: Confirmação Automática via Trigger (CORRETO)
  - Agendamento está PENDENTE (requires_confirmation = true)
  - Usuário cria lembrete → status 'pending'
  - Usuário DEPOIS aprova o agendamento (requires_confirmation: true → false)
  - Trigger dispara e atualiza lembrete para 'confirmed'

  ### Fluxo 2: Confirmação Manual (O QUE ESTAVA QUEBRADO)
  - Agendamento JÁ está CONFIRMADO (requires_confirmation = false)
  - Usuário cria lembrete → status 'pending'
  - Usuário envia lembrete → status 'sent'
  - Cliente responde "SIM" → usuário marca como 'confirmed'

  **IMPORTANTE:** No Fluxo 2, se o agendamento já está confirmado quando o lembrete
  é criado, NADA deve acontecer automaticamente. O lembrete deve seguir o fluxo manual normal.

  ## Solução

  1. Reverter lembretes que foram marcados incorretamente como confirmed
  2. Garantir que o trigger só funciona quando requires_confirmation MUDA
  3. Documentar que UPDATE retroativo nunca deve ser usado neste contexto

  ## Critérios de Reversão

  Um lembrete foi marcado incorretamente se:
  - Status atual é 'confirmed'
  - Agendamento tem requires_confirmation = false
  - confirmed_at é muito próximo de created_at (< 10 segundos)
    → Indica que foi confirmado pela migration, não pelo usuário
  - confirmed_at foi definido nas últimas 48 horas
    → Garante que só revertemos mudanças recentes da migration problemática
*/

-- =====================================================
-- PASSO 1: Reverter lembretes marcados incorretamente
-- =====================================================

-- Identificar e reverter lembretes que foram auto-confirmados incorretamente
UPDATE reminder_notifications
SET
  status = CASE
    -- Se já foi enviado, voltar para 'sent'
    WHEN sent_at IS NOT NULL THEN 'sent'
    -- Se não foi enviado, voltar para 'pending'
    ELSE 'pending'
  END,
  confirmed_at = NULL,
  updated_at = now()
WHERE
  -- Lembrete está marcado como confirmado
  status = 'confirmed'
  -- E o agendamento está confirmado
  AND appointment_id IN (
    SELECT id
    FROM appointments
    WHERE requires_confirmation = false
  )
  -- E foi confirmado recentemente (últimas 48h - período da migration problemática)
  AND confirmed_at > now() - interval '48 hours'
  -- E foi confirmado IMEDIATAMENTE após criação (< 10 segundos)
  -- Isso indica confirmação automática pela migration, não manual pelo usuário
  AND (confirmed_at - created_at) < interval '10 seconds';

-- =====================================================
-- PASSO 2: Garantir que a função do trigger está correta
-- =====================================================

-- Recriar função do trigger com lógica correta
-- Esta função SÓ deve disparar quando requires_confirmation MUDA de true para false
CREATE OR REPLACE FUNCTION sync_reminder_status_on_appointment_confirmation()
RETURNS TRIGGER AS $$
BEGIN
  -- IMPORTANTE: Só atualizar lembretes quando requires_confirmation MUDA
  -- Não fazer nada se o agendamento já estava confirmado antes
  IF OLD.requires_confirmation = true AND NEW.requires_confirmation = false THEN
    -- Atualizar apenas lembretes que existiam ANTES da confirmação
    UPDATE reminder_notifications
    SET
      status = 'confirmed',
      confirmed_at = COALESCE(confirmed_at, now()),
      updated_at = now()
    WHERE
      appointment_id = NEW.id
      AND status IN ('pending', 'sent')
      AND user_id = NEW.user_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- PASSO 3: Recriar trigger
-- =====================================================

DROP TRIGGER IF EXISTS sync_reminder_on_appointment_confirmation ON appointments;

CREATE TRIGGER sync_reminder_on_appointment_confirmation
  AFTER UPDATE ON appointments
  FOR EACH ROW
  WHEN (OLD.requires_confirmation IS DISTINCT FROM NEW.requires_confirmation)
  EXECUTE FUNCTION sync_reminder_status_on_appointment_confirmation();

-- =====================================================
-- COMENTÁRIOS FINAIS
-- =====================================================

/*
  Esta migration corrige definitivamente o problema removendo a lógica de UPDATE retroativo.

  O que foi removido:
  - UPDATE que marcava todos os lembretes de agendamentos confirmados como "confirmed"

  O que foi mantido:
  - Trigger que atualiza lembretes quando requires_confirmation MUDA

  Por que UPDATE retroativo é problemático:
  - Não considera a ordem temporal dos eventos
  - Marca lembretes criados DEPOIS da confirmação do agendamento
  - Quebra o fluxo manual de confirmação via WhatsApp
  - Desabilita incorretamente o botão "Enviar"

  A única forma correta de auto-confirmar é via trigger, que:
  - Só dispara quando requires_confirmation muda de true para false
  - Atualiza apenas lembretes que já existiam no momento da mudança
  - Preserva o fluxo manual para lembretes criados depois
*/
