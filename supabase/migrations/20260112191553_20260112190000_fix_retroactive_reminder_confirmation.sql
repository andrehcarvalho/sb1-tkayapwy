/*
  # Corrigir Marcação Retroativa Incorreta de Lembretes

  1. Problema Identificado
    - A migration anterior marcou TODOS os lembretes de agendamentos confirmados como "confirmed"
    - Isso incluiu lembretes criados DEPOIS que o agendamento já estava aprovado
    - Comportamento incorreto: lembretes novos para agendamentos já aprovados não devem ser auto-confirmados

  2. Comportamento Correto
    - Lembrete criado para agendamento pendente → confirmado automaticamente quando agendamento for aprovado (trigger)
    - Lembrete criado para agendamento já confirmado → deve seguir fluxo manual normal
    - Trigger só deve atualizar lembretes existentes no momento da aprovação do agendamento

  3. Solução
    - Reverter lembretes que foram criados para agendamentos já aprovados
    - Voltar status para "pending" (se não enviado) ou "sent" (se já enviado)
    - Preservar lembretes legitimamente confirmados via trigger

  4. Critérios de Reversão
    - Appointment tem requires_confirmation = false
    - Lembrete tem status = 'confirmed'
    - Lembrete NÃO foi confirmado manualmente (confirmed_at é muito próximo de updated_at da migration)
    - Identificar pela data: lembretes com confirmed_at recente (últimas 24h) que coincidem com a migration
*/

-- =====================================================
-- REVERTER LEMBRETES MARCADOS INCORRETAMENTE
-- =====================================================

-- Reverter lembretes que foram auto-confirmados pela migration anterior
-- Critério: confirmed_at foi definido nas últimas 24 horas E coincide com created_at
-- (indica que foram confirmados pela migration, não pelo trigger ou manualmente)
UPDATE reminder_notifications
SET
  status = CASE
    WHEN sent_at IS NOT NULL THEN 'sent'
    ELSE 'pending'
  END,
  confirmed_at = NULL
WHERE
  status = 'confirmed'
  -- Lembrete foi confirmado recentemente (pela migration incorreta)
  AND confirmed_at > now() - interval '24 hours'
  -- O confirmed_at é muito próximo do created_at, indicando confirmação automática pela migration
  AND confirmed_at - created_at < interval '5 seconds'
  -- Apenas lembretes de agendamentos que já estavam confirmados
  AND appointment_id IN (
    SELECT id
    FROM appointments
    WHERE requires_confirmation = false
  );

-- =====================================================
-- COMENTÁRIOS SOBRE A LÓGICA
-- =====================================================

/*
  A query acima identifica lembretes que foram incorretamente confirmados pela migration anterior.

  Sinais de confirmação incorreta:
  1. confirmed_at muito recente (últimas 24h) - indica que foi pela migration
  2. confirmed_at muito próximo de created_at (< 5 segundos) - confirmação imediata impossível via trigger
  3. Agendamento já estava com requires_confirmation = false

  Esses lembretes são revertidos para:
  - 'sent' se já foram enviados (sent_at preenchido)
  - 'pending' se ainda não foram enviados

  Lembretes legitimamente confirmados (via trigger ou botão manual) são preservados porque:
  - Trigger: confirmed_at seria definido quando requires_confirmation mudou, não na criação
  - Manual: confirmed_at seria muito depois de created_at (usuário demorou para confirmar)
*/
