/*
  # Atualizar customer_name em vendas históricas

  Este script preenche o campo `customer_name` em vendas que:
  - Têm um `client_id` associado (cliente cadastrado)
  - O campo `customer_name` está NULL (vazio)

  ## O que faz:
  - Copia o nome do cliente da tabela `clients` para o campo `customer_name` na tabela `sales`
  - Afeta apenas vendas com status 'finalized' para maior segurança
  - É uma operação segura e reversível (não altera dados de clientes nem exclui nada)

  ## Como executar:
  1. Abra o SQL Editor no Supabase Dashboard
  2. Cole este script
  3. Execute (Run)

  ## Resultado esperado:
  - Vendas antigas agora exibirão o nome do cliente no modal de detalhes
  - Vendas futuras serão preenchidas automaticamente pelo código
*/

-- Atualizar customer_name para vendas finalizadas que têm client_id mas customer_name NULL
UPDATE sales
SET customer_name = clients.name
FROM clients
WHERE sales.client_id = clients.id
  AND sales.customer_name IS NULL
  AND sales.status = 'finalized';

-- Ver quantas vendas foram atualizadas (opcional, apenas para verificar)
-- SELECT COUNT(*) as vendas_atualizadas
-- FROM sales
-- WHERE customer_name IS NOT NULL
--   AND client_id IS NOT NULL
--   AND status = 'finalized';
