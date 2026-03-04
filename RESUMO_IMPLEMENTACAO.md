# Resumo da Implementação - Relatório "Insights por Serviço (Mensal)"

## Status: Implementação Completa (Frontend) - Aguardando Criação da VIEW no Supabase

---

## Arquivos Criados/Modificados

### 1. SQL da VIEW (Para Executar Manualmente)
- **CREATE_SERVICE_PROFIT_VIEW.sql** - Script completo para criar a VIEW no Supabase
- **INSTRUCOES_SQL.md** - Instruções passo a passo para executar o SQL

### 2. Frontend - Novo Componente
- **src/pages/Relatorios/ServiceProfitMonthly.tsx** - Página principal do relatório

### 3. Frontend - Arquivos Modificados
- **src/pages/Relatorios/index.tsx** - Adicionado card do novo relatório
- **src/App.tsx** - Adicionada rota `/app/relatorios/servicos-lucro`

---

## Funcionalidades Implementadas

### 1. VIEW no Supabase
- ✅ Cálculo de receita bruta por serviço
- ✅ Distribuição proporcional de descontos
- ✅ Cálculo de comissões (prioriza valor explícito, depois percentual)
- ✅ Agregação de custos fixos pagos no mês
- ✅ Alocação proporcional de custos fixos por serviço
- ✅ Cálculo de lucro final por serviço
- ✅ Lucro médio por atendimento
- ✅ Proteção contra divisão por zero
- ✅ Preparado para evolução futura (custo de produtos)

### 2. Interface do Usuário
- ✅ Seletor de mês e ano
- ✅ Cards de resumo (receita, descontos, comissões, custos fixos, lucro)
- ✅ Tabela detalhada por serviço
- ✅ Ordenação por: lucro, receita, nome, quantidade de atendimentos
- ✅ Exportação CSV com encoding UTF-8 BOM
- ✅ Estados de loading e erro
- ✅ Mensagens quando não há dados
- ✅ Design responsivo e consistente com o sistema

### 3. Integração
- ✅ Novo card na página de Relatórios
- ✅ Rota configurada no React Router
- ✅ Navegação funcionando
- ✅ Internacionalização preparada (usando traduções existentes)

---

## Como Testar

### Passo 1: Criar a VIEW no Supabase
1. Abra o arquivo `CREATE_SERVICE_PROFIT_VIEW.sql`
2. Copie todo o conteúdo
3. Acesse o SQL Editor no Supabase
4. Cole e execute o script
5. Verifique se não há erros

### Passo 2: Testar no Frontend
1. Execute o sistema: `npm run dev`
2. Faça login
3. Acesse **Relatórios** no menu
4. Clique no card **"Insights por Serviço (Mensal)"**
5. Selecione um mês com dados
6. Verifique se os dados são exibidos corretamente

### Passo 3: Validações Recomendadas
- [ ] Verificar se soma de receitas bate com relatório "Entrada vs Saída"
- [ ] Testar com mês sem dados
- [ ] Testar com mês sem custos fixos pagos
- [ ] Testar exportação CSV
- [ ] Testar ordenação da tabela
- [ ] Testar diferentes meses/anos

---

## Lógica de Cálculo

### 1. Receita por Serviço
```
revenue_total = SUM(appointment_services.unit_price)
```

### 2. Desconto Alocado
```
discount_linha = (unit_price_linha / total_agendamento) × desconto_agendamento
discount_total = SUM(discount_linha)
```

### 3. Comissão
```
Se commission_amount existe:
  usar commission_amount
Senão se commission_percent existe:
  usar (receita_líquida × commission_percent / 100)
Senão se staff.comissao_percentual existe:
  usar (receita_líquida × staff.comissao_percentual / 100)
Senão:
  0
```

### 4. Custo Fixo Alocado
```
fixed_cost_alocado = custo_fixo_total_mes × (receita_servico / receita_total_mes)
```

### 5. Lucro
```
lucro = receita - desconto - comissão - custo_produto - custo_fixo_alocado
lucro_por_atendimento = lucro / quantidade_atendimentos
```

---

## Estrutura dos Dados

### INPUT (Tabelas Base)
- `appointments` (status = 'finalizado')
- `appointment_services` (unit_price, commission_percent, commission_amount)
- `staff` (comissao_percentual)
- `monthly_fixed_costs` (is_paid = true)

### OUTPUT (VIEW)
```typescript
interface ServiceProfitInsight {
  user_id: string
  month: string           // YYYY-MM-01
  service_id: string | null
  service_name: string
  revenue_total: number
  discount_total: number
  commission_total: number
  product_cost_total: number      // 0 nesta versão
  fixed_cost_allocated: number
  profit_total: number
  appointments_count: number
  profit_per_appointment: number
}
```

---

## Evolução Futura - Custo de Produtos

O SQL está preparado para adicionar custo de produtos no futuro. Há duas abordagens documentadas:

### Opção A: BOM (Bill of Materials)
- Usar tabela `service_products` (já existe)
- Calcular custo médio ponderado de `product_purchases`
- Multiplicar quantidade do BOM pelo custo médio

### Opção B: Consumo Real
- Usar `appointment_services.products_used` (se houver dados reais de consumo)
- Somar custos dos produtos consumidos por atendimento

Veja detalhes no arquivo `CREATE_SERVICE_PROFIT_VIEW.sql` na seção "INSTRUÇÕES PARA EVOLUÇÃO FUTURA".

---

## Troubleshooting

### Erro: "relation 'insights_service_profit_monthly' does not exist"
**Solução:** Execute o SQL `CREATE_SERVICE_PROFIT_VIEW.sql` no Supabase

### Dados não aparecem
**Possíveis causas:**
1. Não há agendamentos finalizados no mês selecionado
2. Custos fixos não estão marcados como pagos (`is_paid = false`)
3. VIEW não foi criada corretamente no Supabase

### Totais não batem
**Verificar:**
1. Se todos os agendamentos têm `status = 'finalizado'`
2. Se os custos fixos do mês estão corretos
3. Se não há dados duplicados

---

## Build Status

✅ Build do frontend executado com sucesso
✅ Sem erros de TypeScript
✅ Todos os imports resolvidos corretamente

---

## Próximos Passos

1. Execute o SQL no Supabase (use `INSTRUCOES_SQL.md`)
2. Teste o relatório com dados reais
3. Valide os cálculos comparando com o relatório "Entrada vs Saída"
4. Ajuste estilos/textos se necessário
5. No futuro: implementar custo de produtos quando necessário

---

## Suporte

Se encontrar problemas:
1. Verifique o console do navegador para erros JavaScript
2. Verifique o SQL Editor do Supabase para erros na VIEW
3. Confirme que as tabelas base têm os dados esperados
4. Use as queries de teste em `INSTRUCOES_SQL.md`
