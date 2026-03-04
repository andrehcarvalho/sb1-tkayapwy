# Instruções para Criar a VIEW no Supabase

## Passo 1: Acessar o SQL Editor do Supabase

1. Acesse o painel do Supabase
2. Vá para a seção **SQL Editor** no menu lateral
3. Clique em **New Query**

## Passo 2: Executar o Script SQL

1. Abra o arquivo `CREATE_SERVICE_PROFIT_VIEW.sql` (na raiz do projeto)
2. Copie todo o conteúdo do arquivo
3. Cole no SQL Editor do Supabase
4. Clique em **Run** ou pressione `Ctrl+Enter`

## Passo 3: Verificar a Criação da VIEW

Execute esta query para verificar se a VIEW foi criada:

```sql
SELECT * FROM insights_service_profit_monthly LIMIT 5;
```

Se não houver erro, a VIEW foi criada com sucesso!

## Passo 4: Configurar Permissões (RLS)

A VIEW herda as permissões das tabelas base, mas você pode adicionar políticas adicionais se necessário:

```sql
-- Permitir que usuários autenticados leiam seus próprios dados
-- (Isso já deve funcionar por padrão, mas você pode adicionar explicitamente)
GRANT SELECT ON insights_service_profit_monthly TO authenticated;
```

## Testando a VIEW

Execute esta query para testar com seus dados:

```sql
-- Substitua 'SEU_USER_ID' pelo ID real do usuário
SELECT 
  service_name,
  revenue_total,
  profit_total,
  appointments_count
FROM insights_service_profit_monthly
WHERE user_id = 'SEU_USER_ID'
  AND month = '2024-12-01'  -- Ajuste para o mês desejado
ORDER BY profit_total DESC;
```

## Estrutura da VIEW

A VIEW retorna as seguintes colunas:

- `user_id` - ID do usuário (proprietário do salão)
- `month` - Primeiro dia do mês (formato: YYYY-MM-01)
- `service_id` - ID do serviço (UUID)
- `service_name` - Nome do serviço
- `revenue_total` - Receita bruta do serviço no mês
- `discount_total` - Total de descontos alocados
- `commission_total` - Total de comissões pagas
- `product_cost_total` - Custo de produtos (0 nesta versão)
- `fixed_cost_allocated` - Custo fixo alocado proporcionalmente
- `profit_total` - Lucro final (receita - todos os custos)
- `appointments_count` - Quantidade de atendimentos
- `profit_per_appointment` - Lucro médio por atendimento

## Troubleshooting

### Erro: "relation does not exist"
- Verifique se todas as tabelas base existem (appointments, appointment_services, staff, monthly_fixed_costs)
- Verifique se você está executando o SQL no schema correto (public)

### Erro: "permission denied"
- Certifique-se de estar logado como um usuário com permissões de criação de views
- Se necessário, execute como superusuário

### VIEW retorna dados vazios
- Verifique se há agendamentos com status 'finalizado'
- Verifique se os custos fixos estão marcados como `is_paid = true`
- Confirme que há dados no mês que você está consultando

## Próximos Passos

Após criar a VIEW com sucesso:

1. Acesse o sistema e vá para **Relatórios**
2. Clique no novo card **"Insights por Serviço (Mensal)"**
3. Selecione um mês e ano
4. Verifique se os dados são exibidos corretamente

## Evolução Futura - Custo de Produtos

O arquivo SQL contém comentários detalhados sobre como adicionar custo de produtos no futuro.
Busque por "INSTRUÇÕES PARA EVOLUÇÃO FUTURA" no arquivo SQL para ver as instruções completas.
