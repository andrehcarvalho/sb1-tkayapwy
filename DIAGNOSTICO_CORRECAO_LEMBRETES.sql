-- =====================================================
-- DIAGNÓSTICO: Verificar Correção de Lembretes
-- =====================================================

-- Query 1: Verificar quantos lembretes foram corrigidos
SELECT
  'Lembretes corrigidos' as tipo,
  COUNT(*) as quantidade
FROM reminder_notifications
WHERE
  status IN ('pending', 'sent')
  AND updated_at > now() - interval '5 minutes'
  AND appointment_id IN (
    SELECT id FROM appointments WHERE requires_confirmation = false
  );

-- Query 2: Ver detalhes dos lembretes corrigidos
SELECT
  rn.id,
  rn.status as status_atual,
  rn.created_at as criado_em,
  rn.updated_at as atualizado_em,
  rn.sent_at as enviado_em,
  rn.confirmed_at as confirmado_em,
  a.requires_confirmation as agendamento_requer_confirmacao,
  c.name as cliente,
  a.appointment_date as data_agendamento
FROM reminder_notifications rn
JOIN appointments a ON rn.appointment_id = a.id
LEFT JOIN clients c ON a.client_id = c.id
WHERE
  rn.updated_at > now() - interval '5 minutes'
  AND a.requires_confirmation = false
ORDER BY rn.updated_at DESC;

-- Query 3: Verificar se ainda existem lembretes marcados incorretamente
-- (Essa query deve retornar 0 registros se a correção funcionou)
SELECT
  'Lembretes ainda incorretos' as tipo,
  COUNT(*) as quantidade
FROM reminder_notifications rn
WHERE
  rn.status = 'confirmed'
  AND rn.confirmed_at IS NOT NULL
  AND (rn.confirmed_at - rn.created_at) < interval '10 seconds'
  AND rn.appointment_id IN (
    SELECT id FROM appointments WHERE requires_confirmation = false
  );

-- Query 4: Listar todos os lembretes ativos (não confirmados)
SELECT
  c.name as cliente,
  a.appointment_date as data_agendamento,
  a.appointment_time as hora_agendamento,
  a.requires_confirmation as agendamento_pendente,
  rn.status as status_lembrete,
  rn.created_at as lembrete_criado_em,
  rn.sent_at as lembrete_enviado_em,
  CASE
    WHEN rn.sent_at IS NOT NULL THEN 'Pronto para confirmar quando cliente responder'
    WHEN rn.sent_at IS NULL THEN 'Pronto para enviar'
    ELSE 'Status desconhecido'
  END as proxima_acao
FROM reminder_notifications rn
JOIN appointments a ON rn.appointment_id = a.id
LEFT JOIN clients c ON a.client_id = c.id
WHERE rn.status IN ('pending', 'sent')
ORDER BY a.appointment_date, a.appointment_time;
