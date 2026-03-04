import { createClient } from '@supabase/supabase-js'
import { readFileSync } from 'fs'

const envContent = readFileSync('.env', 'utf-8')
const envVars = {}
envContent.split('\n').forEach(line => {
  const [key, ...valueParts] = line.split('=')
  if (key && valueParts.length) {
    envVars[key.trim()] = valueParts.join('=').trim()
  }
})

const supabase = createClient(
  envVars.VITE_SUPABASE_URL,
  envVars.VITE_SUPABASE_ANON_KEY
)

console.log('=== Verificando funções do banco de dados ===\n')

// Test get_dashboard_kpis
console.log('1. Testando get_dashboard_kpis...')
const { data: kpisData, error: kpisError } = await supabase.rpc('get_dashboard_kpis', {
  p_user_id: '00000000-0000-0000-0000-000000000000',
  p_start_date: '2024-01-01',
  p_end_date: '2024-12-31'
})

if (kpisError) {
  console.log('❌ Erro:', kpisError.message)
} else {
  console.log('✅ Função existe. Retorno:', kpisData)
}

// Test get_daily_revenue
console.log('\n2. Testando get_daily_revenue...')
const { data: revenueData, error: revenueError } = await supabase.rpc('get_daily_revenue', {
  p_user_id: '00000000-0000-0000-0000-000000000000',
  p_start_date: '2024-01-01',
  p_end_date: '2024-12-31'
})

if (revenueError) {
  console.log('❌ Erro:', revenueError.message)
} else {
  console.log('✅ Função existe. Registros retornados:', revenueData?.length || 0)
}

// Test get_staff_performance
console.log('\n3. Testando get_staff_performance...')
const { data: staffData, error: staffError } = await supabase.rpc('get_staff_performance', {
  p_user_id: '00000000-0000-0000-0000-000000000000',
  p_start_date: '2024-01-01',
  p_end_date: '2024-12-31'
})

if (staffError) {
  console.log('❌ Erro:', staffError.message)
} else {
  console.log('✅ Função existe. Registros retornados:', staffData?.length || 0)
}

// Test get_top_services_by_revenue
console.log('\n4. Testando get_top_services_by_revenue...')
const { data: servicesData, error: servicesError } = await supabase.rpc('get_top_services_by_revenue', {
  p_user_id: '00000000-0000-0000-0000-000000000000',
  p_start_date: '2024-01-01',
  p_end_date: '2024-12-31',
  p_limit: 5
})

if (servicesError) {
  console.log('❌ Erro:', servicesError.message)
} else {
  console.log('✅ Função existe. Registros retornados:', servicesData?.length || 0)
}

// Test get_payment_method_distribution
console.log('\n5. Testando get_payment_method_distribution...')
const { data: paymentData, error: paymentError } = await supabase.rpc('get_payment_method_distribution', {
  p_user_id: '00000000-0000-0000-0000-000000000000',
  p_start_date: '2024-01-01',
  p_end_date: '2024-12-31'
})

if (paymentError) {
  console.log('❌ Erro:', paymentError.message)
} else {
  console.log('✅ Função existe. Registros retornados:', paymentData?.length || 0)
}

// Test get_weekly_occupancy
console.log('\n6. Testando get_weekly_occupancy...')
const { data: occupancyData, error: occupancyError } = await supabase.rpc('get_weekly_occupancy', {
  p_user_id: '00000000-0000-0000-0000-000000000000',
  p_start_date: '2024-01-01',
  p_end_date: '2024-12-31'
})

if (occupancyError) {
  console.log('❌ Erro:', occupancyError.message)
} else {
  console.log('✅ Função existe. Registros retornados:', occupancyData?.length || 0)
}
