# Correção: Sincronização de Lembretes com Confirmações Manuais

## Problema Identificado

Quando uma profissional confirma um agendamento manualmente pelo WhatsApp dela (fora do sistema) e depois marca como "confirmado" na agenda, o sistema de lembretes não reconhecia essa confirmação. O agendamento continuava aparecendo na lista de lembretes pendentes.

**Cenário típico:**
1. Cliente agenda pelo sistema público
2. Profissional confirma pelo WhatsApp dela
3. Profissional vai na agenda e marca status como "confirmado"
4. ❌ **PROBLEMA**: Lembrete continua na lista de pendentes

## Solução Implementada

### 1. Trigger de Sincronização Atualizado

Expandimos a função `sync_reminder_status_on_appointment_change()` para detectar quando o status do agendamento muda para "confirmado":

```sql
-- Novo cenário adicionado: confirmação manual
IF NEW.status = 'confirmado' AND OLD.status != 'confirmado' THEN
  UPDATE reminder_notifications
  SET
    status = 'confirmed',
    confirmed_at = NOW()
  WHERE appointment_id = NEW.id
    AND status IN ('pending', 'sent');
END IF;
```

### 2. Funções de Listagem Atualizadas

Atualizamos as funções para **excluir** agendamentos com status "confirmado" da lista de lembretes:

#### `get_appointments_eligible_for_reminders()`
```sql
WHERE a.status NOT IN ('cancelado', 'finalizado', 'confirmado')
```

#### `get_reminder_notification_counts()`
```sql
WHERE a.status NOT IN ('cancelado', 'finalizado', 'confirmado')
```

### 3. Backfill de Dados Existentes

Executamos uma correção em massa para sincronizar lembretes de agendamentos já confirmados:

```sql
UPDATE reminder_notifications rn
SET
  status = 'confirmed',
  confirmed_at = COALESCE(rn.confirmed_at, NOW())
FROM appointments a
WHERE rn.appointment_id = a.id
  AND a.status = 'confirmado'
  AND rn.status IN ('pending', 'sent');
```

**Resultado:** 11 lembretes foram sincronizados automaticamente

## Como Funciona Agora

### Cenário A: Confirmação Manual
```
1. Cliente agenda pelo sistema público
2. Profissional confirma manualmente pelo WhatsApp dela
3. Profissional vai na agenda e clica em "Marcar como Confirmado"
4. ✅ Sistema AUTOMATICAMENTE move o lembrete para histórico
5. ✅ Lembrete fica marcado como "confirmed" sem mensagem enviada
```

### Cenário B: Confirmação via Sistema (já funcionava)
```
1. Cliente agenda pelo sistema público
2. Sistema cria lembrete automático
3. Você aprova o agendamento (requires_confirmation = false)
4. ✅ Lembrete é automaticamente marcado como "confirmed"
```

### Cenário C: Confirmação com Envio de Lembrete
```
1. Cliente agenda pelo sistema público
2. Você envia lembrete pelo sistema
3. Cliente confirma presença
4. Você marca agendamento como "confirmado"
5. ✅ Lembrete mostra: enviado + confirmado (histórico completo)
```

## Benefícios

✅ **Reconhece confirmações manuais**: Agendamentos confirmados fora do sistema são reconhecidos automaticamente

✅ **Lista limpa**: Apenas agendamentos realmente pendentes aparecem na lista de lembretes

✅ **Histórico completo**: Sistema registra tanto confirmações via sistema quanto manuais

✅ **Sem duplicação**: Evita confusão de ver agendamentos já confirmados na lista

✅ **Automático**: Funciona sem necessidade de ação adicional do usuário

## Histórico Preservado

O sistema agora distingue claramente entre:

| Situação | sent_at | confirmed_at | Significado |
|----------|---------|--------------|-------------|
| Lembrete enviado e confirmado | ✓ | ✓ | Confirmação via sistema |
| Confirmação manual | - | ✓ | Confirmado fora do sistema |
| Aguardando confirmação | ✓ | - | Lembrete enviado, sem resposta |
| Sem lembrete | - | - | Nunca foi criado lembrete |

## Testes Realizados

### ✅ Teste 1: Trigger Atualizado
- Função reconhece mudança para status "confirmado"
- Trigger está ativo e funcionando

### ✅ Teste 2: Backfill Executado
- 11 lembretes sincronizados com sucesso
- 0 lembretes pendentes para agendamentos confirmados

### ✅ Teste 3: Filtragem Correta
- Agendamentos confirmados não aparecem na lista
- Contadores de notificação atualizados corretamente

## Migrations Aplicadas

1. `20260221000000_fix_reminder_sync_manual_confirmation.sql`
   - Atualiza trigger de sincronização
   - Executa backfill de dados

2. `20260221000002_fix_reminder_function_exclude_confirmado.sql`
   - Atualiza função de listagem de lembretes

3. `20260221000003_fix_reminder_counts_exclude_confirmado.sql`
   - Atualiza função de contagem de notificações

## Validação no Banco de Dados

Para verificar o funcionamento, execute:

```sql
-- Ver estatísticas
SELECT
  a.status,
  rn.status as reminder_status,
  COUNT(*) as count
FROM appointments a
INNER JOIN reminder_notifications rn ON rn.appointment_id = a.id
WHERE a.date >= CURRENT_DATE - INTERVAL '7 days'
GROUP BY a.status, rn.status
ORDER BY a.status, rn.status;
```

**Resultado esperado:**
- Agendamentos "confirmado" devem ter reminders "confirmed"
- Agendamentos "pendente" devem ter reminders "pending" ou "sent"
- Não deve haver combinações incompatíveis

---

## Resultado Final

✅ **Problema resolvido**: Sistema agora reconhece confirmações manuais e remove automaticamente os lembretes da lista de pendentes, movendo-os para o histórico sem mensagem enviada pelo sistema.
