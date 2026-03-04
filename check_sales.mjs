import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';

const envContent = readFileSync('.env', 'utf-8');
const envVars = {};
envContent.split('\n').forEach(line => {
  const [key, ...valueParts] = line.split('=');
  if (key && valueParts.length) {
    envVars[key.trim()] = valueParts.join('=').trim();
  }
});

const supabase = createClient(
  envVars.VITE_SUPABASE_URL,
  envVars.VITE_SUPABASE_ANON_KEY
);

console.log('=== Verificando estrutura da tabela SALES ===\n');

const { data, error } = await supabase
  .from('sales')
  .select('*')
  .limit(1);

if (error) {
  console.log('Error:', error.message);
} else if (data && data.length > 0) {
  console.log('Colunas existentes na tabela sales:');
  console.log(JSON.stringify(Object.keys(data[0]).sort(), null, 2));
  console.log('\nExemplo de registro:');
  console.log(JSON.stringify(data[0], null, 2));
} else {
  console.log('Tabela sales existe mas está vazia');
}

console.log('\n=== Verificando estrutura da tabela PURCHASE_BATCH_CONSUMPTION ===\n');

const { data: data2, error: error2 } = await supabase
  .from('purchase_batch_consumption')
  .select('*, sales(*)')
  .limit(1);

if (error2) {
  console.log('Error:', error2.message);
} else if (data2 && data2.length > 0) {
  console.log('Colunas existentes:');
  console.log(JSON.stringify(Object.keys(data2[0]).sort(), null, 2));
  console.log('\nExemplo:');
  console.log(JSON.stringify(data2[0], null, 2));
} else {
  console.log('Tabela existe mas está vazia');
}

console.log('\n=== Verificando STOCK_MOVEMENTS ===\n');

const { data: data3, error: error3 } = await supabase
  .from('stock_movements')
  .select('*')
  .limit(1);

if (error3) {
  console.log('Error:', error3.message);
} else if (data3 && data3.length > 0) {
  console.log('Colunas existentes:');
  console.log(JSON.stringify(Object.keys(data3[0]).sort(), null, 2));
} else {
  console.log('Tabela existe mas está vazia');
}
