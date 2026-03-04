# INSTRUÇÕES: SQL para Filtro por Profissional

## PASSO 1: Aplicar SQL no Supabase

### 1.1. Acesse o Supabase SQL Editor
- Vá para: https://supabase.com/dashboard/project/[seu-projeto]/sql
- Ou navegue: Dashboard → SQL Editor → New Query

### 1.2. Copie e Cole o SQL
Copie TODO o conteúdo do arquivo:
```
CREATE_SERVICE_PROFIT_BY_PROFESSIONAL_VIEW.sql
```

### 1.3. Execute o SQL
- Clique em "Run" ou pressione Ctrl+Enter
- Aguarde a mensagem de sucesso

### 1.4. Verifique se funcionou
Execute este teste:
```sql
SELECT * FROM insights_service_profit_by_professional_monthly LIMIT 5;
```

Se retornar dados (ou "sem resultados" se não houver dados), está OK!

---

## O QUE ESTE SQL FAZ?

Cria uma **NOVA VIEW** chamada:
```
insights_service_profit_by_professional_monthly
```

### Diferenças da VIEW antiga:

| VIEW Antiga | VIEW Nova |
|-------------|-----------|
| Agrega por: serviço | Agrega por: serviço + profissional |
| 1 linha por serviço | Múltiplas linhas (1 por profissional) |
| Não tem professional_id | Tem professional_id e professional_name |
| insights_service_profit_monthly | insights_service_profit_by_professional_monthly |

### Exemplo de Dados:

**VIEW ANTIGA (sem profissional):**
```
Mês       | Serviço | Lucro
----------|---------|-------
2025-01   | Corte   | R$ 1.000
```

**VIEW NOVA (com profissional):**
```
Mês       | Serviço | Profissional | Lucro
----------|---------|--------------|-------
2025-01   | Corte   | João         | R$ 600
2025-01   | Corte   | Maria        | R$ 400
```

---

## CAMPOS DA NOVA VIEW

```sql
- user_id              (UUID)
- month                (DATE - primeiro dia do mês)
- service_id           (UUID)
- service_name         (TEXT)
- professional_id      (UUID) ← NOVO!
- professional_name    (TEXT) ← NOVO!
- revenue_total        (NUMERIC)
- discount_total       (NUMERIC)
- commission_total     (NUMERIC)
- product_cost_total   (NUMERIC)
- fixed_cost_allocated (NUMERIC)
- profit_total         (NUMERIC)
- appointments_count   (INTEGER)
- profit_per_appointment (NUMERIC)
```

---

## SEGURANÇA

✅ **Não modifica dados** - Apenas cria uma VIEW (consulta)
✅ **Não afeta VIEW antiga** - É uma VIEW adicional
✅ **Reversível** - Se der problema, pode deletar:
```sql
DROP VIEW IF EXISTS insights_service_profit_by_professional_monthly;
```

---

## APÓS APLICAR O SQL

Me avise que aplicou e eu implemento todo o frontend:
- Dropdown de profissionais
- Filtro funcionando
- Dados corretos por profissional
- Opção "Todos" para ver geral

---

## PROBLEMAS COMUNS

### ❌ Erro: "view already exists"
**Solução:** O SQL usa `CREATE OR REPLACE`, então não deveria dar erro.
Se der, execute antes:
```sql
DROP VIEW IF EXISTS insights_service_profit_by_professional_monthly;
```

### ❌ Erro: "table/column not found"
**Solução:** Verifique se as tabelas existem:
```sql
SELECT * FROM appointments LIMIT 1;
SELECT * FROM appointment_services LIMIT 1;
SELECT * FROM staff LIMIT 1;
SELECT * FROM monthly_fixed_costs LIMIT 1;
```

### ❌ View criada mas sem dados
**Solução:** Normal se não houver agendamentos finalizados ainda.
Teste com:
```sql
SELECT COUNT(*) FROM appointments WHERE status = 'finalizado';
```

---

## PRONTO!

Depois de aplicar o SQL, me avise para eu implementar o frontend! 🚀
