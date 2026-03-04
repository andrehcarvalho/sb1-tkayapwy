# Realtime Setup para Appointments - Instruções de Teste

## O Que Foi Implementado

1. **Migration Aplicada**: A tabela `appointments` foi adicionada à publicação `supabase_realtime`
2. **Logs Detalhados**: O hook `useAgendaNotifications` agora mostra logs detalhados no console
3. **Verificação SQL**: Script para confirmar que a configuração está correta

---

## Como Testar

### 1. Verificar se a Migration foi Aplicada

Execute o arquivo `VERIFY_REALTIME_APPOINTMENTS.sql` no Supabase SQL Editor:

1. Acesse o Supabase Dashboard
2. Vá em **SQL Editor**
3. Abra o arquivo `VERIFY_REALTIME_APPOINTMENTS.sql`
4. Execute todas as queries

**Resultado esperado:**
```
✅ appointments table IS in supabase_realtime publication
```

### 2. Verificar Logs no Console do Navegador

1. Abra a aplicação no navegador
2. Abra o **DevTools** (F12)
3. Vá na aba **Console**
4. Procure por logs com `[Realtime]`

**Logs esperados ao carregar a página:**
```
[Realtime] Initializing appointments subscription for user: <user-id>
[Realtime] Subscription setup complete, waiting for SUBSCRIBED status...
[Realtime] Subscription status changed: CHANNEL_REQUESTED
[Realtime] Subscription status changed: SUBSCRIBED
[Realtime] ✅ Successfully subscribed to appointments changes!
```

### 3. Testar Criação de Appointment

1. Com o console aberto, navegue até **Agenda**
2. Crie um novo agendamento
3. Observe o console

**Logs esperados após criar o appointment:**
```
[Realtime] ✅ Appointment event received!
[Realtime] Event type: INSERT
[Realtime] Full payload: { ... }
[Realtime] Invalidating cache and fetching new counts...
```

### 4. Testar Edição de Appointment

1. Edite um agendamento existente
2. Salve as alterações
3. Observe o console

**Logs esperados:**
```
[Realtime] ✅ Appointment event received!
[Realtime] Event type: UPDATE
[Realtime] Full payload: { ... }
```

### 5. Testar Exclusão de Appointment

1. Exclua um agendamento
2. Observe o console

**Logs esperados:**
```
[Realtime] ✅ Appointment event received!
[Realtime] Event type: DELETE
[Realtime] Full payload: { ... }
```

---

## Troubleshooting

### ❌ Se aparecer "appointments table IS NOT in supabase_realtime publication"

A migration não foi aplicada corretamente. Execute manualmente:

```sql
ALTER PUBLICATION supabase_realtime ADD TABLE appointments;
```

### ❌ Se aparecer "CHANNEL_ERROR" no console

Verifique se:
1. A tabela está na publicação (execute a query de verificação)
2. O Realtime está habilitado no projeto Supabase
3. As RLS policies estão configuradas corretamente

### ❌ Se aparecer "TIMED_OUT" no console

1. Verifique sua conexão com a internet
2. Verifique se o Supabase está operacional
3. Tente recarregar a página (F5)

### ✅ Se aparecer "SUBSCRIBED" mas não receber eventos

1. Verifique se você tem permissão para ver os appointments (RLS)
2. Tente criar um appointment em outra aba para testar
3. Verifique se o `user_id` do appointment corresponde ao usuário logado

---

## Comportamento Esperado Após a Configuração

- **Notificações atualizam automaticamente** sem precisar recarregar a página (F5)
- **Badges de notificação** na sidebar atualizam em tempo real
- **Contadores** de agendamentos pendentes/aprovação atualizam instantaneamente
- **Múltiplas abas** sincronizam automaticamente

---

## Informações Técnicas

### Publicação Realtime

A publicação `supabase_realtime` é usada pelo Supabase para transmitir mudanças via WebSocket. Quando uma tabela é adicionada a esta publicação:

1. Todas as operações (INSERT, UPDATE, DELETE) são capturadas
2. Os dados são filtrados pelas RLS policies do usuário conectado
3. Apenas mudanças autorizadas são transmitidas via WebSocket

### Segurança

- O Realtime **respeita as RLS policies**
- Cada usuário só recebe eventos de appointments que tem permissão para ver
- A conexão WebSocket é autenticada com o JWT do Supabase

### Cache e Performance

- O hook usa cache de 30 segundos para evitar requisições desnecessárias
- Polling de fallback acontece a cada 5 minutos (caso o WebSocket falhe)
- Cache é invalidado quando:
  - Um evento Realtime é recebido
  - A aba volta a ficar visível
  - Meia-noite (para atualizar "hoje")
