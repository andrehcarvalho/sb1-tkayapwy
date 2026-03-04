/*
  # Habilitar Supabase Realtime para appointments
  
  1. Configuração
    - Habilita publicação da tabela `appointments` no Realtime
    - Configura REPLICA IDENTITY FULL para transmitir todos os dados
  
  2. Benefícios
    - Notificações em tempo real de novos agendamentos
    - Atualizações automáticas quando agendamentos são modificados
    - Sincronização instantânea entre múltiplas sessões/dispositivos
  
  3. Segurança
    - Row Level Security (RLS) é automaticamente respeitado
    - Usuários só recebem eventos de dados que têm permissão para ver
    - Nenhuma mudança nas políticas de segurança existentes
  
  4. Notas Importantes
    - Não afeta triggers, índices ou queries existentes
    - REPLICA IDENTITY FULL permite enviar o registro completo nos eventos
    - Impacto mínimo no espaço do WAL (Write-Ahead Log)
*/

-- Habilitar publicação da tabela appointments para Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE appointments;

-- Configurar REPLICA IDENTITY FULL para transmitir dados completos
ALTER TABLE appointments REPLICA IDENTITY FULL;
