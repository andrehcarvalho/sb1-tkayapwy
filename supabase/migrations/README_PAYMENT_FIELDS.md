# Adicionar Campos de Pagamento - Instruções

## Arquivo de Migration Criado

**`20251014000004_add_payment_info_to_sales.sql`**

## O Que Foi Implementado

### 1. Migration (Aplicar Manualmente)
Adiciona 4 novas colunas na tabela `sales`:
- `payment_method`: Método de pagamento (Dinheiro, PIX, Cartão, etc.)
- `payment_status`: Status do pagamento (Pendente ou Pago)
- `customer_name`: Nome do cliente (para vendas walk-in)
- `customer_phone`: Telefone do cliente (para vendas walk-in)

### 2. Código (Já Atualizado)
- `SaleEditor.tsx`: Agora captura informações de pagamento
- Novo card "Informações de Pagamento" na sidebar
- Validação: não permite finalizar sem método de pagamento
- Campos são salvos automaticamente

## Como Aplicar

### Passo 1: Aplicar Migration no Supabase
1. Abra Supabase Dashboard → SQL Editor
2. Copie TODO o conteúdo de `20251014000004_add_payment_info_to_sales.sql`
3. Cole e execute
4. Verifique se aparece: "Payment information columns added to sales table successfully"

### Passo 2: Testar
1. Abra a página de criar nova venda
2. Adicione produtos
3. Observe o novo card "Informações de Pagamento"
4. Selecione um método de pagamento (obrigatório)
5. Escolha status: Pendente ou Pago
6. Finalize a venda

### Passo 3: Verificar no Banco
```sql
SELECT 
  id,
  payment_method,
  payment_status,
  customer_name,
  total,
  closed_at
FROM sales
WHERE status = 'finalized'
ORDER BY closed_at DESC
LIMIT 5;
```

Agora as vendas devem aparecer com método e status corretos!

## Comportamento

### Dropdown Método de Pagamento
Opções disponíveis:
- Dinheiro
- PIX
- Cartão de Débito
- Cartão de Crédito
- Transferência Bancária
- Outro

**Obrigatório para finalizar a venda**

### Radio Buttons Status
- Pendente (padrão)
- Pago

### Campos de Cliente (apenas walk-in)
- Nome do Cliente (opcional)
- Telefone (opcional)

## Validações

1. Não permite finalizar sem método de pagamento
2. Exibe mensagem de erro se tentar finalizar sem selecionar
3. Destaque visual no campo obrigatório (borda vermelha)
4. Botão mostra texto: "Selecione método de pagamento"

## Próximas Melhorias (Opcional)

Para adicionar edição de vendas finalizadas na página Caixa:
1. Adicionar modal de edição
2. Permitir alterar payment_method e payment_status
3. UPDATE direto na tabela sales

Isso pode ser implementado em um próximo passo se necessário.
