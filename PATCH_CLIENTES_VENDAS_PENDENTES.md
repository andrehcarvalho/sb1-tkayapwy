# Patch: Adicionar Vendas Pendentes na Página de Clientes

## Mudanças necessárias no arquivo src/pages/Clientes/index.tsx

### 1. Adicionar imports no início do arquivo (após linha 12):

```typescript
import { PendingSalesModal } from '../../components/Sales/PendingSalesModal'
import { ShoppingCart } from 'lucide-react'
```

### 2. Adicionar interface para PendingSale (após linha 57):

```typescript
interface PendingSale {
  id: string
  closed_at: string
  total: number
  subtotal: number
  discount: number
  payment_method: string
  payment_status: string
  items: {
    product_name: string
    quantity: number
    unit_price: number
    sold_unit: string
  }[]
}
```

### 3. Adicionar estados (após linha 77):

```typescript
const [pendingSales, setPendingSales] = useState<PendingSale[]>([])
const [selectedSale, setSelectedSale] = useState<PendingSale | null>(null)
const [showSaleModal, setShowSaleModal] = useState(false)
```

### 4. Atualizar a função fetchClientAppointments para incluir vendas (substituir a função completa):

```typescript
const fetchClientAppointments = async (clientId: string) => {
  if (!user) return

  setLoadingAppointments(true)
  try {
    // Fetch all appointments for the client
    const { data: allAppointments, error } = await supabase
      .from('appointments')
      .select(`
        id,
        date,
        start_time,
        end_time,
        professional_name,
        category,
        payment_method,
        cost,
        service_revenue_price,
        discount_value,
        status,
        service_id,
        services:service_id (
          name
        ),
        appointment_services(
          id,
          service_id,
          service_name,
          category,
          unit_price,
          duration_minutes,
          professional_id,
          position
        )
      `)
      .eq('client_id', clientId)
      .order('date', { ascending: false })
      .order('start_time', { ascending: false })

    if (error) throw error

    const appointments = (allAppointments || []).map(apt => ({
      ...apt,
      appointment_services: apt.appointment_services || []
    }))
    
    // Separate pending appointments (finalized with "Mensalista (a receber)")
    const pending = appointments.filter(apt => 
      apt.status === 'finalizado' && apt.payment_method === 'Mensalista (a receber)'
    )
    
    setClientAppointments(appointments)
    setPendingAppointments(pending)

    // Fetch pending sales for this client
    const { data: sales, error: salesError } = await supabase
      .from('sales')
      .select(`
        id,
        closed_at,
        total,
        subtotal,
        discount,
        payment_method,
        payment_status
      `)
      .eq('user_id', user.id)
      .eq('client_id', clientId)
      .eq('status', 'finalized')
      .eq('payment_status', 'Pendente')
      .order('closed_at', { ascending: false })

    if (salesError) throw salesError

    // Fetch sale items for each sale
    const enrichedSales: PendingSale[] = []
    for (const sale of sales || []) {
      const { data: items, error: itemsError } = await supabase
        .from('sale_items')
        .select(`
          quantity,
          unit_price,
          sold_unit,
          product_id
        `)
        .eq('sale_id', sale.id)

      if (itemsError) continue

      // Fetch product names
      const productIds = (items || []).map(item => item.product_id)
      const { data: products } = await supabase
        .from('products')
        .select('id, name')
        .in('id', productIds)

      const productsMap = new Map((products || []).map(p => [p.id, p]))

      enrichedSales.push({
        ...sale,
        items: (items || []).map(item => ({
          product_name: productsMap.get(item.product_id)?.name || 'Produto desconhecido',
          quantity: item.quantity,
          unit_price: item.unit_price,
          sold_unit: item.sold_unit
        }))
      })
    }

    setPendingSales(enrichedSales)
  } catch (error: any) {
    console.error('Erro ao buscar dados do cliente:', error)
    setErrorMessage('Erro ao carregar histórico: ' + error.message)
  } finally {
    setLoadingAppointments(false)
  }
}
```

### 5. Atualizar a função calculatePendingTotal (substituir):

```typescript
const calculatePendingTotal = () => {
  const appointmentsTotal = pendingAppointments.reduce((total, apt) => {
    return total + calculateNetValue(apt.service_revenue_price, apt.discount_value)
  }, 0)

  const salesTotal = pendingSales.reduce((total, sale) => {
    return total + sale.total
  }, 0)

  return appointmentsTotal + salesTotal
}
```

### 6. Adicionar handlers para vendas:

```typescript
const handleViewSale = (sale: PendingSale) => {
  setSelectedSale(sale)
  setShowSaleModal(true)
}

const handleSaleUpdated = async () => {
  if (selectedClient) {
    await fetchClientAppointments(selectedClient.id)
  }
}
```

### 7. No JSX, após a seção de agendamentos pendentes (antes do fechamento do div com max-h-64), adicionar:

```tsx
{/* Pending Sales Section */}
{pendingSales.length > 0 && (
  <div className="border-t border-gray-200">
    <div className="px-6 py-3 bg-gray-100">
      <h4 className="text-sm font-semibold text-gray-700 flex items-center">
        <ShoppingCart className="h-4 w-4 mr-2" />
        Vendas Pendentes ({pendingSales.length})
      </h4>
    </div>
    <div className="divide-y divide-gray-200">
      {pendingSales.map((sale) => (
        <div
          key={sale.id}
          className="px-6 py-3 hover:bg-gray-50 flex items-center justify-between"
        >
          <div>
            <p className="text-sm font-medium text-gray-900">
              {new Date(sale.closed_at).toLocaleDateString('pt-BR')}
            </p>
            <p className="text-xs text-gray-600">
              {sale.items.length} item(ns) - {sale.payment_method}
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <p className="text-sm font-semibold text-red-600">
              {formatCurrency(sale.total, profile?.country || 'BR')}
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleViewSale(sale)}
              className="flex items-center space-x-1"
            >
              <Eye className="h-3 w-3" />
              <span>Ver</span>
            </Button>
          </div>
        </div>
      ))}
    </div>
  </div>
)}
```

### 8. Antes do fechamento final do componente (antes do último </div>), adicionar:

```tsx
{/* Sale Details Modal */}
{showSaleModal && selectedSale && (
  <PendingSalesModal
    sale={selectedSale}
    onClose={() => {
      setShowSaleModal(false)
      setSelectedSale(null)
    }}
    onSuccess={handleSaleUpdated}
  />
)}
```

## Resultado Esperado

Após essas mudanças, a página de clientes irá:
- Mostrar vendas pendentes de cada cliente
- Permitir visualizar detalhes das vendas
- Permitir marcar vendas como pagas
- Calcular total pendente incluindo vendas e serviços
