# Checklist de Deploy - Relatório "Insights por Serviço (Mensal)"

## 1. Preparação da Database

- [ ] Abrir Supabase Dashboard
- [ ] Ir para SQL Editor
- [ ] Copiar conteúdo de `CREATE_SERVICE_PROFIT_VIEW.sql`
- [ ] Executar o script completo
- [ ] Verificar se não há erros
- [ ] Testar a VIEW com query de exemplo:
  ```sql
  SELECT * FROM insights_service_profit_monthly LIMIT 5;
  ```

## 2. Verificação do Frontend

- [ ] Build executado com sucesso (`npm run build`)
- [ ] Sem erros de TypeScript
- [ ] Arquivo `ServiceProfitMonthly.tsx` criado
- [ ] Arquivo `index.tsx` atualizado (novo card)
- [ ] Arquivo `App.tsx` atualizado (nova rota)

## 3. Testes Locais

- [ ] Executar `npm run dev`
- [ ] Fazer login no sistema
- [ ] Navegar para Relatórios
- [ ] Verificar se aparece o card "Insights por Serviço (Mensal)"
- [ ] Clicar no card e acessar o relatório
- [ ] Selecionar um mês com dados
- [ ] Verificar se os dados são carregados
- [ ] Testar ordenação da tabela
- [ ] Testar exportação CSV
- [ ] Verificar responsividade (mobile/desktop)

## 4. Validação de Dados

- [ ] Comparar receita total com relatório "Entrada vs Saída"
- [ ] Verificar se descontos estão sendo alocados corretamente
- [ ] Verificar se comissões estão corretas
- [ ] Verificar se custos fixos foram alocados proporcionalmente
- [ ] Testar com mês sem dados (deve mostrar mensagem apropriada)
- [ ] Testar com mês sem custos fixos pagos

## 5. Deploy para Produção

- [ ] Commit das mudanças
- [ ] Push para repositório
- [ ] Deploy automático ou manual
- [ ] Verificar se VIEW foi criada na database de produção
- [ ] Testar relatório em produção com dados reais

## 6. Documentação e Comunicação

- [ ] Documentar o novo relatório (se necessário)
- [ ] Comunicar aos usuários sobre o novo recurso
- [ ] Treinar equipe se necessário

## 7. Monitoramento Pós-Deploy

- [ ] Verificar logs de erro
- [ ] Monitorar performance da VIEW
- [ ] Coletar feedback dos usuários
- [ ] Ajustar se necessário

## Arquivos Importantes

- `CREATE_SERVICE_PROFIT_VIEW.sql` - SQL para criar a VIEW
- `INSTRUCOES_SQL.md` - Instruções detalhadas
- `RESUMO_IMPLEMENTACAO.md` - Documentação completa
- `src/pages/Relatorios/ServiceProfitMonthly.tsx` - Componente principal

## Rollback (Se Necessário)

Caso precise reverter a implementação:

1. Remover a VIEW:
   ```sql
   DROP VIEW IF EXISTS insights_service_profit_monthly;
   ```

2. Reverter mudanças no código:
   - Remover card do `index.tsx`
   - Remover rota do `App.tsx`
   - Remover arquivo `ServiceProfitMonthly.tsx`

## Status Atual

- ✅ SQL da VIEW criado
- ✅ Frontend implementado
- ✅ Rotas configuradas
- ✅ Build testado e funcionando
- ⏳ Aguardando criação da VIEW no Supabase
- ⏳ Aguardando testes com dados reais

## Próximo Passo

**AÇÃO IMEDIATA:** Executar o SQL no Supabase para criar a VIEW!

Arquivo: `CREATE_SERVICE_PROFIT_VIEW.sql`
Instruções: `INSTRUCOES_SQL.md`
