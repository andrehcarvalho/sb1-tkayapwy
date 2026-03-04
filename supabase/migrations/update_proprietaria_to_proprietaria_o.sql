/*
  # Atualizar função "Proprietária" para "Proprietária(o)"

  1. Alterações
    - Atualiza todos os registros na tabela `staff` que tenham `funcao = 'Proprietária'` para `funcao = 'Proprietária(o)'`
    - Torna o termo mais inclusivo e neutro quanto ao gênero

  2. Notas Importantes
    - Esta migração atualiza apenas registros existentes
    - Novas contas já serão criadas automaticamente com "Proprietária(o)"
    - A lógica de filtro no frontend já foi atualizada para reconhecer ambas as variações

  3. Como Aplicar
    - Execute este script no SQL Editor do Supabase Dashboard
    - Ou use: supabase db push (se estiver usando Supabase CLI localmente)
*/

-- Atualizar registros existentes de "Proprietária" para "Proprietária(o)"
UPDATE staff
SET funcao = 'Proprietária(o)'
WHERE funcao = 'Proprietária';
