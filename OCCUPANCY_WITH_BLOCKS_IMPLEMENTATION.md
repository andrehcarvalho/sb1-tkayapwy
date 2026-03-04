# Implementação: Taxa de Ocupação com Bloqueios e Turnos Individuais

## Problema Identificado

A taxa de ocupação não estava considerando:
1. **Turnos individuais** (`staff_shifts`) - profissionais podem trabalhar horários diferentes do salão
2. **Bloqueios de folga** (`staff_time_off`) - férias, atestados e folgas devem reduzir horas disponíveis

Isso causava distorções no cálculo de ocupação, especialmente quando:
- Um profissional trabalhava em dias fechados (ex: domingo)
- Um profissional estava de férias mas o sistema contava suas horas como disponíveis
- Profissionais tinham horários parciais diferentes do horário do salão

## Solução Implementada

### 1. Função `get_staff_performance` (Performance Individual)

**Lógica de Horas Disponíveis:**
```
Para cada profissional:
  1. Verificar se tem turnos em staff_shifts
     - Se SIM: usar horas dos turnos (ignora salon_hours.is_open)
     - Se NÃO: herdar horários de salon_hours (respeita is_open)

  2. Calcular bloqueios em staff_time_off
     - Identificar dias bloqueados no período
     - Calcular interseção exata entre bloqueio e horário de trabalho
     - Converter para minutos bloqueados

  3. Calcular horas disponíveis finais
     - Horas Disponíveis = (Turnos OU Salão) - Bloqueios
     - Garantir que resultado nunca seja negativo
```

**CTEs Criados:**
- `staff_shifts_available`: Minutos dos turnos individuais
- `salon_hours_available`: Minutos do salão (fallback)
- `staff_blocked_minutes`: Minutos bloqueados por folgas
- `staff_available_minutes`: Cálculo final considerando prioridade e bloqueios

**Taxa de Ocupação:**
```
occupancy_rate = (minutos_ocupados / minutos_disponíveis) × 100
Limitado a máximo 100%
```

### 2. Função `get_weekly_occupancy` (Visão Semanal)

**Lógica de Agregação:**
```
Para cada dia da semana:
  1. Para cada profissional ativo:
     - Se tem turno configurado para o dia: usar horário do turno
     - Se não tem turno: usar horário do salão (se is_open = true)
     - Se salão fechado e sem turno: 0 horas

  2. Para cada profissional, calcular bloqueios do dia:
     - Somar horas bloqueadas de staff_time_off
     - Calcular interseção exata entre bloqueio e dia de trabalho

  3. Calcular horas disponíveis do dia:
     - Somar (horas_profissional - bloqueios_profissional) para todos
     - Multiplicar pela quantidade de dias do tipo no período
     - Garantir que resultado nunca seja negativo
```

**CTEs Criados:**
- `staff_hours_per_day`: Horas por profissional por dia da semana
- `staff_blocked_hours_per_day`: Horas bloqueadas por profissional por dia
- `available_hours_per_day`: Agregação final de horas disponíveis

### 3. Cálculo de Interseção de Bloqueios

Quando um bloqueio em `staff_time_off` cobre apenas parte de um dia:

```sql
EXTRACT(EPOCH FROM (
  LEAST(sto.ends_at, (day + interval '1 day')::timestamptz) -
  GREATEST(sto.starts_at, day::timestamptz)
)) / 60  -- converte para minutos
```

**Exemplos:**
- Bloqueio: 10:00 às 14:00 → 4 horas bloqueadas
- Bloqueio: 23:00 de hoje até 02:00 de amanhã → divide em 2 dias (1h + 2h)
- Bloqueio de dia inteiro → todas as horas do turno bloqueadas

## Cenários de Teste

### Cenário 1: Profissional com turno em dia fechado
```
Salão: Segunda fechado (is_open = false)
Profissional A: Turno segunda 09:00-18:00 (9 horas)
Resultado: 9 horas disponíveis (ignora fechamento do salão)
```

### Cenário 2: Profissional em férias
```
Profissional B: Turno segunda a sexta 08:00-17:00
Bloqueio: Férias de 10/02 a 17/02
Resultado: 0 horas disponíveis nos dias 10-17/02
```

### Cenário 3: Bloqueio parcial
```
Profissional C: Turno terça 08:00-18:00 (10 horas)
Bloqueio: Médico terça 14:00-16:00
Resultado: 8 horas disponíveis (10 - 2)
```

### Cenário 4: Profissional sem turno específico
```
Salão: Quarta 09:00-19:00, aberto
Profissional D: Sem turno configurado
Resultado: 10 horas disponíveis (herda do salão)
```

### Cenário 5: Mix de profissionais
```
Visão Semanal - Segunda:
- Profissional A: 9h (turno próprio)
- Profissional B: 0h (férias)
- Profissional C: 9h (turno próprio)
- Profissional D: 10h (herda salão)
Total: 28 horas disponíveis na segunda
```

## Validações Implementadas

1. **Taxa de ocupação nunca ultrapassa 100%**
   - Função `LEAST()` garante teto de 100%

2. **Horas disponíveis nunca são negativas**
   - Função `GREATEST(..., 0)` garante piso de 0

3. **Bloqueios respeitam limites do período**
   - `GREATEST(p_start_date, sto.starts_at::date)`
   - `LEAST(p_end_date, sto.ends_at::date)`

4. **Consistência de dias da semana**
   - `weekday` usa 0-6 (domingo = 0) em ambas as tabelas
   - Conversão correta de `EXTRACT(DOW)` que retorna 0-6

## Arquivo de Testes

O arquivo `TEST_OCCUPANCY_WITH_BLOCKS.sql` contém 7 testes:

1. **Test 1**: Mostra configuração de turnos
2. **Test 2**: Lista bloqueios ativos
3. **Test 3**: Compara horários salão vs turnos
4. **Test 4**: Performance individual (valida ≤100%)
5. **Test 5**: Ocupação semanal (valida ≤100%)
6. **Test 6**: Impacto detalhado de bloqueios
7. **Test 7**: Profissionais trabalhando em dias fechados

## Impacto na Interface

As telas de relatórios agora mostram dados mais precisos:

### Página Início (Dashboard)
- KPI de ocupação considera bloqueios
- Performance de profissionais ajustada por folgas

### Página Relatórios > Visão Geral
- Gráfico de ocupação semanal preciso
- Tabela de performance individual realista

### Página Relatórios > Operacional
- Taxa de ocupação reflete disponibilidade real
- Identifica profissionais com alta carga vs disponibilidade

## Benefícios

1. **Precisão**: Taxa de ocupação reflete realidade operacional
2. **Planejamento**: Identifica períodos de baixa cobertura
3. **Gestão**: Facilita decisões sobre contratação e escalas
4. **Transparência**: Profissionais veem apenas suas horas efetivamente disponíveis
5. **Flexibilidade**: Suporta horários individualizados

## Migrações Aplicadas

- `fix_occupancy_include_shifts_and_time_off.sql`
  - Atualiza `get_staff_performance`
  - Atualiza `get_weekly_occupancy`
  - Adiciona cálculo de bloqueios
  - Implementa prioridade turnos > salão

## Próximos Passos Recomendados

1. Monitorar relatórios após implementação
2. Validar cálculos com dados reais de usuários
3. Considerar adicionar alertas quando ocupação ultrapassa 80%
4. Avaliar adicionar relatório de aproveitamento por profissional
