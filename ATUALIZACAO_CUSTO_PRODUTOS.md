# Atualização: Custo de Produtos Incluído no Relatório

## O que mudou?

O relatório **"Insights por Serviço (Mensal)"** agora inclui o **custo real de produtos** no cálculo de lucro por serviço!

## Versão Anterior (V1)
- ❌ Custo de produtos = 0 (não calculado)
- Apenas 4 colunas de custo: Desconto, Comissão, Custo Fixo

## Versão Atual (V2)
- ✅ Custo de produtos = valor real dos produtos consumidos
- 5 colunas de custo: Desconto, Comissão, **Produtos**, Custo Fixo
- Novo card de resumo "Produtos" na cor rosa
- Exportação CSV atualizada com coluna de produtos

## Como funciona?

### Origem dos Dados
O custo é extraído do campo `appointment_services.products_used` (JSONB), que armazena:

```json
[
  {
    "product_id": "uuid",
    "product_name": "Shampoo XYZ",
    "quantity_used": 1.5,
    "unit_cost": 10.00,
    "total_cost": 15.00
  }
]
```

### Cálculo no Relatório
1. Para cada linha de serviço, soma o `total_cost` de todos os produtos usados
2. Agrega por serviço no mês
3. Subtrai do lucro: `lucro = receita - desconto - comissão - produtos - custo_fixo`

## Arquivos Atualizados

### 1. SQL da VIEW (Execute Novamente!)
- **CREATE_SERVICE_PROFIT_VIEW_V2.sql** (NOVO - substituir a V1)
- Adiciona CTE para calcular custo de produtos
- Extrai dados do JSONB `products_used`

### 2. Frontend
- **ServiceProfitMonthly.tsx** (ATUALIZADO)
- Novo card "Produtos" com ícone ShoppingCart em rosa
- Nova coluna na tabela
- CSV atualizado com coluna adicional
- Grid mudou de 5 para 6 cards

## AÇÃO NECESSÁRIA

### Passo 1: Atualizar a VIEW no Supabase

Você **PRECISA** executar o novo SQL para substituir a VIEW:

1. Abra o Supabase SQL Editor
2. Copie o conteúdo de `CREATE_SERVICE_PROFIT_VIEW_V2.sql`
3. Execute o script
4. A VIEW será substituída (CREATE OR REPLACE)

### Passo 2: Verificar no Sistema

1. Acesse o relatório no sistema
2. Selecione um mês com dados
3. Verifique se aparece o novo card "Produtos"
4. Verifique se a coluna de produtos aparece na tabela
5. Teste a exportação CSV

## Exemplo de Impacto no Lucro

### Antes (sem custo de produtos)
```
Receita:        R$ 1.000
- Desconto:     R$    50
- Comissão:     R$   300
- Custo Fixo:   R$   100
= Lucro:        R$   550  ❌ INCORRETO
```

### Depois (com custo de produtos)
```
Receita:        R$ 1.000
- Desconto:     R$    50
- Comissão:     R$   300
- Produtos:     R$   150  ✅ NOVO
- Custo Fixo:   R$   100
= Lucro:        R$   400  ✅ CORRETO
```

## Validação

Para validar se está funcionando:

```sql
-- Verificar se há produtos sendo usados
SELECT 
  service_name,
  product_cost_total,
  appointments_count
FROM insights_service_profit_monthly
WHERE user_id = 'SEU_USER_ID'
  AND month = '2024-12-01'
  AND product_cost_total > 0
ORDER BY product_cost_total DESC;
```

Se retornar linhas, está funcionando!

## Comparação Visual

### Interface Antes
```
┌────────┬─────────┬─────────┬────────────┬───────┐
│ Receita│ Desconto│ Comissão│ Custo Fixo │ Lucro │
└────────┴─────────┴─────────┴────────────┴───────┘
```

### Interface Depois
```
┌────────┬─────────┬─────────┬─────────┬────────────┬───────┐
│ Receita│ Desconto│ Comissão│ Produtos│ Custo Fixo │ Lucro │
└────────┴─────────┴─────────┴─────────┴────────────┴───────┘
```

## Cores dos Cards

- 🟢 Receita Total: Verde
- 🟠 Descontos: Laranja
- 🔵 Comissões: Azul
- 🩷 **Produtos: Rosa** (NOVO)
- ⚫ Custos Fixos: Cinza
- 🟢/🔴 Lucro Total: Verde/Vermelho

## Troubleshooting

### Problema: Coluna "Produtos" não aparece
**Solução:** Execute o SQL V2 no Supabase

### Problema: Custo de produtos sempre R$ 0,00
**Possíveis causas:**
1. Produtos não estão sendo adicionados aos agendamentos
2. Campo `products_used` está vazio
3. VIEW antiga (V1) ainda está ativa

**Verificar:**
```sql
SELECT products_used 
FROM appointment_services 
WHERE products_used IS NOT NULL 
LIMIT 5;
```

### Problema: Erro ao carregar relatório
**Verificar:**
- Console do navegador para erros JavaScript
- VIEW foi criada corretamente no Supabase
- Campo `product_cost_total` existe na VIEW

## Arquivos Disponíveis

- ✅ `CREATE_SERVICE_PROFIT_VIEW_V2.sql` - SQL atualizado
- ✅ `src/pages/Relatorios/ServiceProfitMonthly.tsx` - Componente atualizado
- ✅ Build testado e funcionando
- ✅ Sem erros de TypeScript

## Próximos Passos

1. ✅ Frontend atualizado (pronto)
2. ⏳ Executar SQL V2 no Supabase (AÇÃO NECESSÁRIA)
3. ⏳ Testar com dados reais
4. ⏳ Validar valores comparando com dados conhecidos

---

**IMPORTANTE:** Não esqueça de executar o SQL V2 no Supabase para ativar esta funcionalidade!
