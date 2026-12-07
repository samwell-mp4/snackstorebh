import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

const sharpPath = 'C:\\Users\\User\\Downloads\\Catalogo Novo Snack Store BH-20261013T151552Z-1-001\\Catalogo Novo Snack Store BH\\node_modules\\sharp';
const sharp = require(sharpPath);

const baseDir = 'C:\\Users\\User\\Downloads\\Catalogo Novo Snack Store BH-20261013T151552Z-1-001\\Catalogo Novo Snack Store BH';
const targetDir = path.resolve('public/perfumes/colecao-nova');

if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

console.log('--- 1. INICIANDO COPIA E OTIMIZAÇÃO WEBP DAS FOTOS ---');

// Mapeamento dos 52 produtos do novo catálogo
const newCatalogJs = fs.readFileSync(path.join(baseDir, 'produtos_data.js'), 'utf8');
const func = new Function(newCatalogJs + '; return SNACK_WHATSAPP_PRODUCTS;');
const newProds = func();

console.log(`Carregados ${newProds.length} produtos do catálogo oficial.`);

// Copiar fotos extras de 021 se o folder 48 estiver vazio
const cocoDir = path.join(baseDir, 'snackstore_site/fotos_perfumes/Arabic_25ml/1/Perfumes/Perfumes/021 - Channel Coco');
const folder48 = path.join(baseDir, '48 - BRAND 021 COCO');
if (fs.existsSync(cocoDir)) {
  const cocoFiles = fs.readdirSync(cocoDir);
  cocoFiles.forEach(cf => {
    const src = path.join(cocoDir, cf);
    const dest = path.join(folder48, cf);
    if (!fs.existsSync(dest)) {
      try { fs.copyFileSync(src, dest); } catch (e) {}
    }
  });
}

// Otimizar e copiar todas as imagens para public/perfumes/colecao-nova
let totalProcessed = 0;
let totalSavedBytes = 0;

for (const np of newProds) {
  let dirToUse = np.dirName;
  if (dirToUse === '16 - BRAND 323 ELIXIR') dirToUse = '26 - BRAND 323 ELIXIR';
  if (dirToUse === '35 - SKATE(COPIA)') dirToUse = '15 - BRAND 347 SKATEBOARD';

  const fullDir = path.join(baseDir, dirToUse);
  if (!fs.existsSync(fullDir)) {
    console.warn(`Diretório não encontrado: ${fullDir}`);
    continue;
  }

  const files = fs.readdirSync(fullDir).filter(f => {
    const ext = path.extname(f).toLowerCase();
    return ['.webp', '.jpg', '.jpeg', '.png'].includes(ext);
  });

  for (const f of files) {
    const srcPath = path.join(fullDir, f);
    const baseName = path.parse(f).name;
    const destName = `${baseName}.webp`;
    const destPath = path.join(targetDir, destName);

    const origStat = fs.statSync(srcPath);
    
    // Otimizar com sharp para WebP (max 1200px width/height, quality 82, effort 6)
    try {
      const buffer = await sharp(srcPath)
        .resize({ width: 1200, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82, effort: 6 })
        .toBuffer();

      fs.writeFileSync(destPath, buffer);
      totalProcessed++;
      const saved = origStat.size - buffer.length;
      if (saved > 0) totalSavedBytes += saved;
    } catch (err) {
      // Fallback: copiar direto se der erro
      fs.copyFileSync(srcPath, destPath);
      totalProcessed++;
    }
  }
}

console.log(`✅ ${totalProcessed} imagens processadas e salvas em public/perfumes/colecao-nova/!`);
console.log(`Economia total de espaço: ${(totalSavedBytes / (1024 * 1024)).toFixed(2)} MB.`);
