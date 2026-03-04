/*
  # Remover Versões Específicas da Função

  ## Problema

  O DROP CASCADE genérico não funciona porque há múltiplas versões.
  Precisamos dropar cada assinatura específica.

  ## Solução

  Dropar cada variante da função explicitamente por assinatura.
*/

-- Remover versão com 3 parâmetros (2 obrigatórios + 1 opcional)
DROP FUNCTION IF EXISTS create_reminder_for_appointment(uuid, uuid, text);

-- Remover versão com 4 parâmetros (2 obrigatórios + 2 opcionais)
DROP FUNCTION IF EXISTS create_reminder_for_appointment(uuid, uuid, text, text);
