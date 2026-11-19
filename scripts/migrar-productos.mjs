// Script de migración: sube todos los productos del JSON local a Supabase
// Ejecutar con: node scripts/migrar-productos.mjs
// Requiere que el .env.local esté configurado

import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Leer credenciales del .env.local
const envContent = readFileSync(join(__dirname, '../.env.local'), 'utf-8');
const envVars = Object.fromEntries(
  envContent.split('\n')
    .filter(l => l.includes('='))
    .map(l => l.split('=').map(p => p.trim()))
);

const supabaseUrl = envVars['NEXT_PUBLIC_SUPABASE_URL'];
const supabaseKey = envVars['NEXT_PUBLIC_SUPABASE_ANON_KEY'];

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ No se encontraron las credenciales en .env.local');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Leer productos del JSON local
const productosJson = JSON.parse(
  readFileSync(join(__dirname, '../data/productos.json'), 'utf-8')
);

console.log(`📦 Encontré ${productosJson.length} productos en el JSON local`);

async function migrar() {
  // Verificar conexión
  const { data: test, error: testError } = await supabase
    .from('productos')
    .select('count')
    .limit(1);

  if (testError) {
    console.error('❌ Error de conexión con Supabase:', testError.message);
    console.log('\n🔧 Posibles causas:');
    console.log('  - El proyecto está pausado en Supabase');
    console.log('  - Las credenciales son incorrectas');
    console.log('  - La tabla "productos" no existe (ejecutá el SQL primero)');
    process.exit(1);
  }

  console.log('✅ Conexión con Supabase OK');

  // Verificar si ya hay datos
  const { count } = await supabase
    .from('productos')
    .select('*', { count: 'exact', head: true });

  if (count && count > 0) {
    console.log(`⚠️  Ya hay ${count} productos en Supabase.`);
    console.log('   Para re-migrar, primero borrá todos los registros en Supabase.');
  }

  // Mapear productos del JSON al formato de Supabase
  const productosParaSubir = productosJson.map((p) => ({
    codigo: p.id,                                    // El ID viejo queda como código
    nombre: p.nombre,
    categoria: p.categoria,
    precio_minorista: p.precio_minorista,
    precio_mayorista: p.precio_mayorista || null,
    cantidad_minima_mayorista: p.cantidad_minima_mayorista || null,
    imagen: p.imagen || null,
    imagenes: p.imagenes || [],
    stock: p.stock || 0,
  }));

  console.log('\n🚀 Subiendo productos a Supabase...');

  // Subir en lotes de 10 para no saturar
  const LOTE = 10;
  let exitosos = 0;
  let fallidos = 0;

  for (let i = 0; i < productosParaSubir.length; i += LOTE) {
    const lote = productosParaSubir.slice(i, i + LOTE);
    const { data, error } = await supabase.from('productos').insert(lote);

    if (error) {
      console.error(`❌ Error en lote ${i / LOTE + 1}:`, error.message);
      fallidos += lote.length;
    } else {
      exitosos += lote.length;
      console.log(`  ✓ Lote ${i / LOTE + 1}: ${lote.map(p => p.nombre).join(', ')}`);
    }
  }

  console.log('\n📊 Resultado de la migración:');
  console.log(`  ✅ Exitosos: ${exitosos}`);
  if (fallidos > 0) console.log(`  ❌ Fallidos: ${fallidos}`);
  console.log('\n🎉 ¡Migración completada!');
}

migrar().catch(console.error);
