# Sistema de Autorização de Serviços por Profissional

## Resumo

Implementação completa de um sistema de gerenciamento de serviços autorizados para cada profissional da equipe. O sistema permite que o proprietário selecione quais serviços cada profissional pode realizar.

## Características Principais

### 1. Todos os Serviços Selecionados por Padrão
- Ao criar um novo profissional, todos os serviços existentes são automaticamente selecionados
- Profissionais existentes foram automaticamente autorizados para todos os serviços durante a migração
- Interface intuitiva com checkboxes hierárquicos por categoria

### 2. Interface com Acordeão
- Serviços organizados por categoria
- Cada categoria pode ser expandida/colapsada individualmente
- Checkbox da categoria com três estados:
  - Vazio: nenhum serviço selecionado
  - Indeterminado (-): alguns serviços selecionados
  - Marcado (✓): todos os serviços selecionados
- Contador mostrando quantos serviços estão selecionados por categoria

### 3. Seleção em Cascata
- Marcar/desmarcar categoria seleciona/deseleciona todos os serviços dela
- Marcar/desmarcar serviço individual atualiza estado da categoria
- Validação impede salvar profissional sem nenhum serviço selecionado

## Estrutura do Banco de Dados

### Tabela: `staff_services`

```sql
CREATE TABLE staff_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT unique_staff_service UNIQUE (staff_id, service_id)
);
```

### Políticas de Segurança (RLS)

- **SELECT**: Usuários podem ver apenas suas próprias autorizações
- **INSERT**: Validação garante que staff e serviço pertencem ao usuário
- **DELETE**: Usuários podem remover apenas suas próprias autorizações

### Índices

- `(user_id, staff_id)` - Buscar serviços autorizados de um profissional
- `(user_id, service_id)` - Buscar profissionais autorizados para um serviço
- `staff_id` - Performance em joins
- `service_id` - Performance em joins

## Arquivos Criados/Modificados

### Novos Arquivos

1. **Migration**: `supabase/migrations/[timestamp]_create_staff_services_table.sql`
   - Cria tabela `staff_services`
   - Configura RLS e políticas de segurança
   - Faz backfill de profissionais existentes com todos os serviços

2. **Hook**: `src/hooks/useStaffServices.ts`
   - Carrega serviços e autorizações existentes
   - Agrupa serviços por categoria
   - Gerencia seleção/deseleção de serviços
   - Calcula estado de cada categoria (none/partial/all)
   - Salva autorizações no banco de dados

3. **Component**: `src/components/Equipe/CategoryAccordion.tsx`
   - Componente de acordeão para cada categoria
   - Header com checkbox, nome, contador e ícone
   - Lista de serviços com checkboxes individuais
   - Expansão/colapso animado

### Arquivos Modificados

1. **StaffModal**: `src/components/Equipe/StaffModal.tsx`
   - Adiciona seção "Serviços Autorizados"
   - Integra hook `useStaffServices`
   - Renderiza acordeões de categorias
   - Validação de pelo menos um serviço selecionado
   - Passa serviços selecionados para funções de save/update

2. **Equipe Page**: `src/pages/Equipe/index.tsx`
   - Atualiza `handleSaveStaff` para receber e salvar serviços selecionados
   - Atualiza `handleUpdateStaff` para deletar autorizações antigas e inserir novas
   - Mantém integridade transacional

## Fluxo de Dados

### Criar Novo Profissional

1. Usuário abre modal
2. Hook carrega todos os serviços do usuário
3. Todos os serviços são selecionados por padrão
4. Usuário pode desmarcar serviços indesejados
5. Ao salvar:
   - Insere profissional na tabela `staff`
   - Insere autorizações na tabela `staff_services`
   - Recarrega lista de profissionais

### Editar Profissional Existente

1. Usuário abre modal de edição
2. Hook carrega serviços do usuário e autorizações do profissional
3. Checkboxes refletem serviços autorizados
4. Usuário modifica seleção
5. Ao salvar:
   - Atualiza dados básicos na tabela `staff`
   - Deleta todas as autorizações antigas
   - Insere novas autorizações
   - Recarrega lista de profissionais

## Validações

### Frontend
- Nome obrigatório
- Função obrigatória
- Email com formato válido (se preenchido)
- Comissão entre 0% e 100% (se preenchida)
- **Pelo menos um serviço selecionado**

### Backend (RLS + Constraints)
- `staff_id` e `service_id` devem pertencer ao mesmo `user_id`
- Constraint `UNIQUE (staff_id, service_id)` previne duplicatas
- Foreign keys com `ON DELETE CASCADE` para limpeza automática

## Comportamento Padrão

- **Novo profissional**: Todos os serviços marcados
- **Profissional existente**: Carrega serviços autorizados do banco
- **Erro ao carregar**: Fallback para todos os serviços
- **Sem serviços cadastrados**: Mostra mensagem orientando cadastrar serviços

## Preparação para Futuro

O sistema está pronto para integração com o agendamento online:

1. Tabela `staff_services` já existe e está populada
2. Query para buscar profissionais autorizados para um serviço:
   ```sql
   SELECT s.* FROM staff s
   INNER JOIN staff_services ss ON s.id = ss.staff_id
   WHERE ss.service_id = 'SERVICE_ID_HERE'
   AND s.ativo = true
   ```
3. Sistema não altera agendamento online atual
4. Quando necessário, basta filtrar profissionais pela query acima

## Próximos Passos (Futuro)

1. Integrar com agendamento online para mostrar apenas profissionais autorizados
2. Adicionar filtro na agenda para visualizar apenas serviços autorizados de cada profissional
3. Considerar relatórios de quais serviços cada profissional está realizando
4. Opção de copiar autorizações de um profissional para outro

## Testes Recomendados

1. Criar novo profissional e verificar que todos os serviços estão selecionados
2. Desmarcar alguns serviços e salvar
3. Reabrir modal de edição e verificar que seleção foi mantida
4. Marcar/desmarcar categoria inteira e verificar cascata
5. Tentar salvar sem serviços e verificar validação
6. Editar profissional existente e alterar serviços autorizados
7. Verificar no banco de dados que registros foram criados corretamente
