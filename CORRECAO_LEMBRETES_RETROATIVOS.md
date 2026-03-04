# Correção de Lembretes Marcados Incorretamente como Confirmados

## Problema Identificado

A migration `20260112185513` executou um UPDATE retroativo que marcou TODOS os lembretes de agendamentos confirmados como "confirmed", incluindo:
- Lembretes criados DEPOIS que o agendamento já estava aprovado
- Lembretes que deveriam seguir o fluxo manual normal

## Comportamento Correto

### Cenário 1: Agendamento Pendente → Confirmado
1. Cliente cria agendamento (requires_confirmation = true)
2. Profissional cria lembrete (status = 'pending')
3. Profissional envia lembrete (status = 'sent')
4. **Profissional aprova agendamento** (requires_confirmation = false)
5. **Trigger atualiza automaticamente o lembrete** (status = 'confirmed')

### Cenário 2: Agendamento Já Confirmado
1. Cliente cria agendamento que não precisa aprovação (requires_confirmation = false)
2. Profissional cria lembrete (status = 'pending')
3. Profissional envia lembrete (status = 'sent')
4. **Profissional confirma manualmente** via botão "Confirmar"
5. Lembrete atualizado para (status = 'confirmed')

### Cenário 3: Múltiplos Lembretes
1. Agendamento confirmado tem primeiro lembrete enviado e confirmado
2. **Profissional cria segundo lembrete** (status = 'pending')
3. Segundo lembrete deve seguir fluxo manual normal
4. **NÃO deve ser auto-confirmado** só porque o agendamento já está aprovado

## Solução Aplicada

### Migration: `20260112190000_fix_retroactive_reminder_confirmation.sql`

Reverte lembretes marcados incorretamente como "confirmed" baseado nos critérios:

1. **confirmed_at recente** (últimas 24 horas) - indica que foi pela migration problemática
2. **confirmed_at próximo de created_at** (< 5 segundos) - confirmação instantânea impossível
3. **Agendamento com requires_confirmation = false** - já estava aprovado

Lembretes revertidos para:
- `'sent'` se já foram enviados (sent_at preenchido)
- `'pending'` se ainda não foram enviados

### Lembretes Preservados

A migration preserva corretamente:
- **Confirmados via trigger**: confirmed_at definido quando agendamento mudou de status
- **Confirmados manualmente**: confirmed_at muito depois de created_at (tempo real do usuário)

## Fluxo Correto Atual

```
Agendamento Pendente:
├─ Criar Lembrete → pending
├─ Enviar Lembrete → sent
└─ Aprovar Agendamento → TRIGGER atualiza lembrete para confirmed ✓

Agendamento Já Aprovado:
├─ Criar Lembrete → pending
├─ Enviar Lembrete → sent
└─ Botão "Confirmar" → confirmed (manual) ✓
```

## Trigger Atual (Correto)

```sql
CREATE TRIGGER sync_reminder_on_appointment_confirmation
  AFTER UPDATE ON appointments
  FOR EACH ROW
  WHEN (OLD.requires_confirmation IS DISTINCT FROM NEW.requires_confirmation)
  EXECUTE FUNCTION sync_reminder_status_on_appointment_confirmation();
```

O trigger:
- ✅ Dispara APENAS quando `requires_confirmation` MUDA
- ✅ Atualiza apenas lembretes existentes no momento da mudança
- ✅ NÃO afeta lembretes criados depois da aprovação

## Verificação

Para verificar se a correção funcionou:

```sql
-- Ver lembretes e seus status
SELECT
  r.id,
  r.status,
  r.created_at,
  r.sent_at,
  r.confirmed_at,
  a.requires_confirmation as appointment_requires_confirmation,
  EXTRACT(EPOCH FROM (r.confirmed_at - r.created_at)) as seconds_to_confirm
FROM reminder_notifications r
JOIN appointments a ON r.appointment_id = a.id
ORDER BY r.created_at DESC;
```

Lembretes corretos devem ter:
- Se `confirmed`: `confirmed_at` deve ser bem depois de `created_at` (mais de 1 minuto)
- Se `sent`: deve ter `sent_at` preenchido
- Se `pending`: nem `sent_at` nem `confirmed_at` preenchidos
