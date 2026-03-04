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

console.log('=== Verificando SALES com status finalized ===\n');

const { data: sales, error: salesError } = await supabase
  .from('sales')
  .select('*')
  .eq('status', 'finalized')
  .limit(3);

if (salesError) {
  console.log('Error:', salesError.message);
} else {
  const count = sales ? sales.length : 0;
  console.log('Total de vendas finalizadas:', count);
  if (sales && sales.length > 0) {
    console.log('\nPrimeira venda:');
    console.log(JSON.stringify(sales[0], null, 2));
  }
}

console.log('\n=== Verificando SALE_ITEMS ===\n');

const { data: items, error: itemsError } = await supabase
  .from('sale_items')
  .select('*')
  .limit(1);

if (itemsError) {
  console.log('Error:', itemsError.message);
} else if (items && items.length > 0) {
  console.log('Colunas existentes em sale_items:');
  console.log(JSON.stringify(Object.keys(items[0]).sort(), null, 2));
  console.log('\nExemplo:');
  console.log(JSON.stringify(items[0], null, 2));
} else {
  console.log('Tabela existe mas esta vazia');
}

console.log('\n=== Verificando PRODUCTS ===\n');

const { data: products, error: productsError } = await supabase
  .from('products')
  .select('id, name, product_type, base_unit, stock_quantity_base')
  .limit(3);

if (productsError) {
  console.log('Error:', productsError.message);
} else {
  const pcount = products ? products.length : 0;
  console.log('Total de produtos:', pcount);
  if (products && products.length > 0) {
    console.log('\nProdutos:');
    products.forEach(p => {
      console.log('- ' + p.name + ' (' + p.product_type + ') - Estoque: ' + p.stock_quantity_base + ' ' + p.base_unit);
    });
  }
}
