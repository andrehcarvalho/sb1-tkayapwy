# PROBLEMAS IDENTIFICADOS NO SALE EDITOR

## Problema 1: Ao salvar cria nova venda

**Causa:**
A função `fetchSaleData()` (linha 486) está sendo chamada após salvar. Essa função tem lógica que:
1. Se não há `existingSaleId`, cria uma NOVA venda (linhas 301-315)
2. Isso acontece porque após salvar, a função recarrega dados e interpreta como se fosse uma nova comanda

**Linha problemática:**
```typescript
// Linha 486 em handleSaveSale
await fetchSaleData()  // ← Cria nova venda!
```

**Solução:**
NÃO chamar `fetchSaleData()` após salvar. A venda já está salva e atualizada.
Apenas recarregar os itens se necessário.

---

## Problema 2: Ao finalizar diz que não tem itens

**Causa:**
A função `checkItemCountInDB()` (linhas 136-145) está ERRADA!

```typescript
const checkItemCountInDB = async (): Promise<number> => {
  if (!sale) return 0
  const { data, error } = await supabase
    .from('sale_items')
    .select('id', { count: 'exact', head: true })  // ← head: true
    .eq('sale_id', sale.id)

  if (error) throw error
  return data?.length || 0  // ← ERRADO! Com head:true, data é null
}
```

**Problema:**
- `head: true` = Supabase retorna apenas headers (count), sem dados
- `data` será `null`, então `data?.length` = `undefined`
- `undefined || 0` = `0`
- Resultado: sempre retorna 0 itens!

**Solução:**
Usar o count correto do Supabase:

```typescript
const checkItemCountInDB = async (): Promise<number> => {
  if (!sale) return 0
  const { count, error } = await supabase
    .from('sale_items')
    .select('*', { count: 'exact', head: true })
    .eq('sale_id', sale.id)

  if (error) throw error
  return count || 0  // ← Correto!
}
```

---

## Resumo das Correções Necessárias

### Correção 1: Remover fetchSaleData após salvar
**Linha 486:**
```typescript
// ANTES:
await fetchSaleData()

// DEPOIS:
// Removido - não precisa recarregar
```

### Correção 2: Corrigir checkItemCountInDB
**Linhas 136-145:**
```typescript
// ANTES:
const { data, error } = await supabase
  .from('sale_items')
  .select('id', { count: 'exact', head: true })
  .eq('sale_id', sale.id)

if (error) throw error
return data?.length || 0

// DEPOIS:
const { count, error } = await supabase
  .from('sale_items')
  .select('*', { count: 'exact', head: true })
  .eq('sale_id', sale.id)

if (error) throw error
return count || 0
```

---

## Por Que Isso Acontece?

1. **fetchSaleData() cria vendas duplicadas:**
   - Após salvar, não há `existingSaleId` no contexto
   - `fetchSaleData()` acha que é uma nova sessão
   - Cria nova venda walk-in (linhas 301-315)

2. **checkItemCountInDB() sempre retorna 0:**
   - Supabase com `head: true` não retorna `data`
   - Precisa usar `count` do response
   - Documentação: https://supabase.com/docs/reference/javascript/select

---

## Teste Após Correção

1. Criar venda
2. Adicionar produtos
3. Salvar → Não deve criar nova venda
4. Reabrir mesma venda → Itens devem estar lá
5. Finalizar → Deve funcionar!

