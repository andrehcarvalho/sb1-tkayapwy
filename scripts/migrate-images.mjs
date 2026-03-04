import { createClient } from '@supabase/supabase-js';
import { readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: join(__dirname, '..', '.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Error: Missing Supabase credentials in .env file');
  console.error('Please ensure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

const IMAGE_MAPPINGS = [
  {
    assetKey: 'hero_desktop',
    filePath: 'public/pv_image.jpg',
    altText: 'Profissional de beleza usando Kllino para gerenciar seu negócio',
  },
  {
    assetKey: 'hero_mobile',
    filePath: 'public/pv_image_-_editado.jpg',
    altText: 'Profissional de beleza usando Kllino para gerenciar seu negócio',
  },
  {
    assetKey: 'feature_agenda',
    filePath: 'public/agenda_inteligente.png',
    altText: 'Tela de agenda inteligente do Kllino mostrando agendamentos organizados',
  },
  {
    assetKey: 'feature_clientes',
    filePath: 'public/gestao_de_clientes.png',
    altText: 'Interface de gestão de clientes com histórico completo',
  },
  {
    assetKey: 'feature_financeiro',
    filePath: 'public/relatorio_financeiro.png',
    altText: 'Dashboard financeiro com relatórios de receitas e despesas',
  },
  {
    assetKey: 'feature_equipe',
    filePath: 'public/controle_de_equipe.png',
    altText: 'Painel de controle de equipe e gerenciamento de profissionais',
  },
  {
    assetKey: 'feature_estoque',
    filePath: 'public/estoque_inteligente.png',
    altText: 'Sistema de controle de estoque com rastreamento de produtos',
  },
  {
    assetKey: 'feature_agendamento',
    filePath: 'public/agendamento_online.png',
    altText: 'Interface de agendamento online disponível 24/7 para clientes',
  },
];

async function authenticateUser() {
  console.log('\n=== AUTHENTICATION ===');
  console.log('Please provide your Kllino admin credentials to upload images:');

  const readline = await import('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const email = await new Promise((resolve) => {
    rl.question('Email: ', resolve);
  });

  const password = await new Promise((resolve) => {
    rl.question('Password: ', (answer) => {
      resolve(answer);
    });
  });

  rl.close();

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim(),
    password: password.trim(),
  });

  if (error) {
    console.error('\nAuthentication failed:', error.message);
    return null;
  }

  console.log('✓ Authentication successful\n');
  return data.user;
}

async function uploadImage(mapping, userId) {
  const projectRoot = join(__dirname, '..');
  const fullPath = join(projectRoot, mapping.filePath);

  if (!existsSync(fullPath)) {
    console.log(`⚠ File not found: ${mapping.filePath}`);
    return { success: false, error: 'File not found' };
  }

  try {
    console.log(`\nUploading ${mapping.assetKey}...`);

    const fileBuffer = readFileSync(fullPath);
    const fileExt = mapping.filePath.split('.').pop();
    const fileName = `${mapping.assetKey}-${Date.now()}.${fileExt}`;
    const storagePath = `${userId}/${fileName}`;

    console.log(`  - File size: ${(fileBuffer.length / 1024).toFixed(2)} KB`);
    console.log(`  - Uploading to storage...`);

    const { error: uploadError } = await supabase.storage
      .from('marketing-images')
      .upload(storagePath, fileBuffer, {
        contentType: `image/${fileExt}`,
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) {
      console.error(`  ✗ Upload failed:`, uploadError.message);
      return { success: false, error: uploadError.message };
    }

    const { data: { publicUrl } } = supabase.storage
      .from('marketing-images')
      .getPublicUrl(storagePath);

    console.log(`  - Saving to database...`);

    const { data: existingAsset } = await supabase
      .from('marketing_assets')
      .select('id, storage_path')
      .eq('user_id', userId)
      .eq('asset_key', mapping.assetKey)
      .maybeSingle();

    if (existingAsset) {
      await supabase.storage
        .from('marketing-images')
        .remove([existingAsset.storage_path]);

      const { error: updateError } = await supabase
        .from('marketing_assets')
        .update({
          image_url: publicUrl,
          storage_path: storagePath,
          alt_text: mapping.altText,
          file_size: fileBuffer.length,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existingAsset.id);

      if (updateError) {
        console.error(`  ✗ Database update failed:`, updateError.message);
        return { success: false, error: updateError.message };
      }
    } else {
      const { error: insertError } = await supabase
        .from('marketing_assets')
        .insert({
          user_id: userId,
          asset_key: mapping.assetKey,
          image_url: publicUrl,
          storage_path: storagePath,
          alt_text: mapping.altText,
          is_active: true,
          file_size: fileBuffer.length,
        });

      if (insertError) {
        console.error(`  ✗ Database insert failed:`, insertError.message);
        return { success: false, error: insertError.message };
      }
    }

    console.log(`  ✓ Successfully uploaded ${mapping.assetKey}`);
    return { success: true, url: publicUrl };
  } catch (err) {
    console.error(`  ✗ Error:`, err.message);
    return { success: false, error: err.message };
  }
}

async function main() {
  console.log('╔════════════════════════════════════════════╗');
  console.log('║   Kllino Marketing Images Migration Tool  ║');
  console.log('╚════════════════════════════════════════════╝\n');

  const user = await authenticateUser();
  if (!user) {
    console.error('Failed to authenticate. Exiting...');
    process.exit(1);
  }

  console.log('=== UPLOADING IMAGES ===\n');

  const results = {
    success: [],
    failed: [],
  };

  for (const mapping of IMAGE_MAPPINGS) {
    const result = await uploadImage(mapping, user.id);

    if (result.success) {
      results.success.push(mapping.assetKey);
    } else {
      results.failed.push({ key: mapping.assetKey, error: result.error });
    }
  }

  console.log('\n=== MIGRATION SUMMARY ===\n');
  console.log(`✓ Successfully uploaded: ${results.success.length} images`);
  console.log(`✗ Failed: ${results.failed.length} images\n`);

  if (results.success.length > 0) {
    console.log('Successfully uploaded:');
    results.success.forEach((key) => console.log(`  ✓ ${key}`));
  }

  if (results.failed.length > 0) {
    console.log('\nFailed uploads:');
    results.failed.forEach(({ key, error }) => {
      console.log(`  ✗ ${key}: ${error}`);
    });
  }

  console.log('\n=== NEXT STEPS ===\n');
  console.log('1. Access your admin panel at: /app/admin/marketing-assets');
  console.log('2. Verify all images are uploaded correctly');
  console.log('3. You can now update images through the admin panel');
  console.log('4. The Benefits page will automatically use the new images\n');

  await supabase.auth.signOut();
  process.exit(results.failed.length > 0 ? 1 : 0);
}

main();
