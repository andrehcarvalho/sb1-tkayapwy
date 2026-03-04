# Instruções - Melhorias no Sistema de Vendas

## O que foi implementado:

### 1. Seleção de Cliente nas Vendas
- Adicionado componente `ClientSelectInput` que permite buscar e selecionar clientes cadastrados
- Funciona da mesma forma que no agendamento
- Permite criar novo cliente se não encontrado

### 2. Opção "Mensalista (a receber)"
- Nova opção de pagamento para clientes que pagam mensalmente
- Quando selecionada, o status de pagamento fica automaticamente em "Pendente"
- OBRIGATÓRIO selecionar um cliente quando usar esta opção

### 3. Vínculo Cliente x Venda
- Vendas agora podem ser vinculadas a clientes através do campo `client_id`
- Isso permitirá (em futuras implementações):
  - Ver histórico de compras do cliente
  - Calcular saldo devedor do cliente
  - Gerenciar pagamentos mensalistas

## Mudanças no Database que você precisa fazer:

### Passo 1: Acesse o Supabase Dashboard
1. Vá em https://supabase.com/dashboard
2. Selecione seu projeto
3. Vá em "SQL Editor"

### Passo 2: Execute a Migration

Cole e execute este SQL:

```sql
/*
  # Add client support and monthly payment option to sales
  
  1. Purpose
    - Ensure client_id column exists in sales table
    - Add support for monthly payment tracking (mensalista)
    - Update payment methods to include "Mensalista (a receber)"
  
  2. Changes
    - Add/verify client_id column with foreign key to clients table
    - Update payment_method constraint to include "Mensalista (a receber)"
    - Add index for client_id lookups
*/

-- Ensure client_id column exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'sales' AND column_name = 'client_id'
  ) THEN
    ALTER TABLE public.sales ADD COLUMN client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL;
    RAISE NOTICE 'Added client_id column to sales';
  END IF;
END $$;

-- Drop existing payment_method constraint if it exists
ALTER TABLE public.sales DROP CONSTRAINT IF EXISTS sales_payment_method_check;

-- Add updated payment_method constraint with "Mensalista (a receber)"
ALTER TABLE public.sales 
ADD CONSTRAINT sales_payment_method_check 
CHECK (payment_method IS NULL OR payment_method IN (
  'Dinheiro', 
  'PIX', 
  'Cartão de Débito', 
  'Cartão de Crédito', 
  'Transferência Bancária', 
  'Mensalista (a receber)',
  'Outro'
));

-- Create index for client_id if it doesn't exist
CREATE INDEX IF NOT EXISTS sales_client_id_idx ON public.sales(client_id) 
  WHERE client_id IS NOT NULL;

-- Add comment
COMMENT ON COLUMN public.sales.client_id IS 'Reference to client for monthly billing and customer tracking';

-- Update payment_method comment
COMMENT ON COLUMN public.sales.payment_method IS 'Payment method: Dinheiro, PIX, Cartão de Débito, Cartão de Crédito, Transferência Bancária, Mensalista (a receber), or Outro';

DO $$
BEGIN
  RAISE NOTICE 'Client support and monthly payment option added to sales table successfully';
END $$;
```

### Passo 3: Clique em "Run"

A migration vai:
- ✅ Adicionar campo `client_id` se não existir
- ✅ Atualizar constraint para aceitar "Mensalista (a receber)"
- ✅ Criar índice para melhor performance
- ✅ Adicionar comentários explicativos

## Como usar as novas funcionalidades:

### Vendas com Cliente:
1. Ao criar uma venda (walk-in), você verá um campo "Cliente (Opcional)"
2. Digite o nome ou telefone para buscar
3. Selecione o cliente da lista
4. Se escolher "Mensalista (a receber)", o cliente é obrigatório

### Vendas Mensalistas:
1. Selecione o cliente
2. Escolha "Mensalista (a receber)" como método de pagamento
3. O status ficará automaticamente em "Pendente"
4. Ao finalizar, a venda ficará vinculada ao cliente
5. O sistema redirecionará para a página de clientes

## Próximos Passos (Futuras Implementações):

Para completar o sistema de mensalistas, ainda faltaria:

1. **Visualizar vendas pendentes do cliente**
   - Na página de clientes, mostrar lista de vendas pendentes
   - Calcular saldo devedor total

2. **Marcar venda como paga**
   - Adicionar botão para alterar status de Pendente para Pago
   - Registrar data do pagamento

3. **Relatório de mensalistas**
   - Lista de todos os clientes com saldo devedor
   - Total a receber por cliente
   - Histórico de pagamentos

Quer que eu implemente alguma dessas funcionalidades agora?
