# Como Adicionar Filtro de Profissional ao Relatório

## Mudança Simples! Apenas 3 passos:

### 1. Execute o SQL Atualizado no Supabase

Use o arquivo: `UPDATE_VIEW_WITH_PROFESSIONAL.sql`

Este SQL já foi criado e está pronto. Ele atualiza a view para incluir `professional_id`.

### 2. Baixe o Componente Atualizado  

Vou disponibilizar o componente completo atualizado em um arquivo separado para você copiar.

### 3. Ou Faça as Mudanças Manualmente

Se preferir fazer manualmente, as mudanças são:

#### A) Adicionar na interface (linha ~24):
```typescript
interface ServiceProfitabilityInsight {
  // ... campos existentes ...
  professional_id: string | null  // ADICIONAR ESTA LINHA
  // ... resto dos campos ...
}
```

#### B) Adicionar interface para Staff (depois da interface ProfitabilitySummary):
```typescript
interface Staff {
  id: string
  name: string
}
```

#### C) Adicionar nos imports do lucide-react:
```typescript
import { 
  // ... imports existentes ...
  Users  // ADICIONAR ESTE
} from 'lucide-react'
```

#### D) Adicionar estados (depois do useState de selectedYear):
```typescript
const [selectedProfessional, setSelectedProfessional] = useState<string>('all')
const [staffList, setStaffList] = useState<Staff[]>([])
```

#### E) Adicionar useEffect para buscar staff (antes do fetchProfitabilityData):
```typescript
useEffect(() => {
  const fetchStaff = async () => {
    if (!user) return
    
    try {
      const { data, error } = await supabase
        .from('staff')
        .select('id, name')
        .eq('user_id', user.id)
        .eq('active', true)
        .order('name')

      if (error) throw error
      setStaffList(data || [])
    } catch (error) {
      console.error('Error fetching staff:', error)
    }
  }

  fetchStaff()
}, [user])
```

#### F) Atualizar a função fetchProfitabilityData para aceitar professionalId:
```typescript
const fetchProfitabilityData = async (month: number, year: number, professionalId: string): Promise<ProfitabilitySummary> => {
  // ... código existente ...
  
  let query = supabase
    .from('insights_service_profitability_hourly')
    .select('*')
    .eq('user_id', user.id)
    .eq('month', monthDate)

  // ADICIONAR ESTE IF:
  if (professionalId !== 'all') {
    query = query.eq('professional_id', professionalId)
  }

  const { data, error } = await query
  
  // ... depois do map dos rawServices, ADICIONAR:
  
  let services: ServiceProfitabilityInsight[] = []
  
  if (professionalId === 'all') {
    // Agrupar dados por service_id
    const serviceMap = new Map<string, ServiceProfitabilityInsight>()
    
    rawServices.forEach(service => {
      const key = service.service_id || 'unknown'
      
      if (serviceMap.has(key)) {
        const existing = serviceMap.get(key)!
        existing.revenue_total += service.revenue_total
        existing.discount_total += service.discount_total
        existing.commission_total += service.commission_total
        existing.product_cost_total += service.product_cost_total
        existing.fixed_cost_allocated += service.fixed_cost_allocated
        existing.profit_total += service.profit_total
        existing.appointments_count += service.appointments_count
        existing.total_minutes += service.total_minutes
        existing.total_hours += service.total_hours
        
        // Recalcular médias
        existing.profit_per_appointment = existing.appointments_count > 0 
          ? existing.profit_total / existing.appointments_count 
          : 0
        existing.profit_per_hour = existing.total_hours > 0 
          ? existing.profit_total / existing.total_hours 
          : 0
        existing.avg_minutes_per_appointment = existing.appointments_count > 0
          ? existing.total_minutes / existing.appointments_count
          : 0
      } else {
        serviceMap.set(key, { ...service, professional_id: null })
      }
    })
    
    services = Array.from(serviceMap.values())
  } else {
    services = rawServices
  }
  
  // Filtrar por mínimo de atendimentos
  services = services.filter(s => s.appointments_count >= minAppointments)
  
  // ... resto do código permanece igual
}
```

#### G) Atualizar useEffect que chama fetchReport:
```typescript
useEffect(() => {
  fetchReport()
}, [selectedMonth, selectedYear, selectedProfessional, user, minAppointments])  // ADICIONAR selectedProfessional
```

#### H) Atualizar a chamada de fetchReport:
```typescript
const data = await fetchProfitabilityData(selectedMonth, selectedYear, selectedProfessional)
```

#### I) Adicionar função helper:
```typescript
const getProfessionalName = () => {
  if (selectedProfessional === 'all') return 'Todos os Profissionais'
  const staff = staffList.find(s => s.id === selectedProfessional)
  return staff ? staff.name : 'Profissional'
}
```

#### J) No JSX, adicionar dropdown de profissional (depois do filtro de período):
```typescript
{/* Professional Filter */}
<div className="flex items-center space-x-2">
  <Users className="h-4 w-4 text-gray-500" />
  <div className="relative">
    <select
      value={selectedProfessional}
      onChange={(e) => setSelectedProfessional(e.target.value)}
      className="appearance-none bg-white border border-gray-300 rounded-lg px-4 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
    >
      <option value="all">Todos os Profissionais</option>
      {staffList.map(staff => (
        <option key={staff.id} value={staff.id}>
          {staff.name}
        </option>
      ))}
    </select>
    <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
  </div>
</div>
```

#### K) Atualizar o título da tabela:
```typescript
<h3 className="text-lg font-semibold text-gray-900">
  Rentabilidade por Serviço - {getProfessionalName()}
</h3>
```

---

## Pronto!

Após essas mudanças, o relatório terá o filtro de profissional funcionando perfeitamente!

Quando "Todos os Profissionais" está selecionado, ele agrupa os dados por serviço (somando todos os profissionais).
Quando um profissional específico está selecionado, mostra apenas os dados daquele profissional.

