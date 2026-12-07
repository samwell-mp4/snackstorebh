import fs from 'fs';
import path from 'path';
import { brandPerfumes } from '../src/brandPerfumesData.js';
import { perfumes as currentArabicPerfumes } from '../src/perfumesData.js';

const baseDir = 'C:\\Users\\User\\Downloads\\Catalogo Novo Snack Store BH-20261013T151552Z-1-001\\Catalogo Novo Snack Store BH';
const targetPublicDir = path.resolve('public/perfumes/colecao-nova');

// Carregar produtos_data.js
const rawJs = fs.readFileSync(path.join(baseDir, 'produtos_data.js'), 'utf8');
const func = new Function(rawJs + '; return SNACK_WHATSAPP_PRODUCTS;');
const newProds = func();

console.log(`Carregados ${newProds.length} produtos de produtos_data.js.`);

// Helper para obter fotos webp de uma pasta
function getWebpImagesForDir(dirName) {
  let d = dirName;
  if (d === '16 - BRAND 323 ELIXIR') d = '26 - BRAND 323 ELIXIR';
  if (d === '35 - SKATE(COPIA)') d = '15 - BRAND 347 SKATEBOARD';

  const fullDir = path.join(baseDir, d);
  if (!fs.existsSync(fullDir)) return [];

  const files = fs.readdirSync(fullDir).filter(f => {
    const ext = path.extname(f).toLowerCase();
    return ['.webp', '.jpg', '.jpeg', '.png'].includes(ext);
  });

  return files.map(f => {
    const baseName = path.parse(f).name;
    return `/perfumes/colecao-nova/${baseName}.webp`;
  });
}

// Mapa dos códigos da loja para os dados de newProds
// Para cada produto em newProds, associamos com o storeCode correto
const productCodeMap = {
  // Árabes (Axxx)
  'A007': { code: 'A007', dir: '1 - ARABIC A007 FAKHAR PRETO' },
  'A038': { code: 'A038', dir: '3 - ARABIC A038 AMEER' },
  'A019': { code: 'A019', dir: '4 - ARABIC A019 CHIFRE' },
  'A010': { code: 'A010', dir: '5 - ARABIC A010' },
  'A032': { code: 'A032', dir: '6 - ARABIC A032 DOCE MISTERIO' },
  'A025': { code: 'A025', dir: '7 - ARABIC A025 BLUSH' },
  'A001': { code: 'A001', dir: '9 - ARABIC A001 ASAD' },
  'A033': { code: 'A033', dir: '10 - ARABIC A033 YARA' },
  'A002': { code: 'A002', dir: '11 - ARABIC A002 YARA ROSA' },
  'A006': { code: 'A006', dir: '12 - ARABIC A006 FAKAR' },
  'A008': { code: 'A008', dir: '53 - A008 FAKHAR OURO' },

  // Brand Collection (Bxxx)
  '157': { code: 'B136', dir: '8 - BRAND 157 CHARLOTA' },
  '073': { code: 'B137', dir: '13 - BRAND 073 POISON GIRL' },
  '066': { code: 'B039', dir: '14 - BRAND 066 SILVER INTENSE' },
  '347': { code: 'B138', dir: '15 - BRAND 347 SKATEBOARD' },
  '323': { code: 'B139', dir: '26 - BRAND 323 ELIXIR' },
  '205': { code: 'B140', dir: '17 - BRAND 205 DIVINE' },
  '246': { code: 'B141', dir: '18 - BRAND 246 BURBERRY' },
  '427': { code: 'B142', dir: '19 - BRAND 427 ROBO' },
  '070': { code: 'B041', dir: '20 - BRAND 070 BLEU CHANEL' },
  '402': { code: 'B143', dir: '21 - BRAND 402 ERBA PURA' },
  '001': { code: 'B144', dir: '22 - BRAND 001' },
  '005': { code: 'B003', dir: '23 - BRAND 005 ONE MILLION' },
  '446': { code: 'B145', dir: '24 - BRAND 446 SCANDAL INTENSE' },
  '296': { code: 'B146', dir: '25 - BRAND 296 PHANTOM' },
  '323b': { code: 'B147', dir: '26 - BRAND 323 ELIXIR' },
  '480': { code: 'B148', dir: '27 - BRAND 480 OLYMPEA ABSOLU' },
  '383': { code: 'B149', dir: '28 - BRAND 383 La Nuit Trésor Fleur de Nuit da Lancôme' },
  '069': { code: 'B150', dir: '29 - BRAND 069 (La Nuit Night Flower)' },
  '440': { code: 'B151', dir: '30 - BRAND 440 ROBO PHANTOM ELIXIR' },
  '250': { code: 'B152', dir: '31 - BRAND 250 MOST WANTED MEN' },
  '017': { code: 'B017', dir: '32 - BRAND NINA017' },
  '445': { code: 'B153', dir: '34 - BRAND 445 PARADOXE' },
  '347b': { code: 'B154', dir: '15 - BRAND 347 SKATEBOARD' },
  '115': { code: 'B068', dir: '36 - BRAND 115 MIU MIU' },
  '105': { code: 'B061', dir: '37 - BRAND 105 LADY MILLION' },
  '028': { code: 'B155', dir: '38 - BRAND 028 HUGO BOSS' },
  '361': { code: 'B086', dir: '39 - BRAND 361 Libre' },
  '435': { code: 'B156', dir: '40 - BRAND 435 BURBERRY GODDESS' },
  '087': { code: 'B050', dir: '41 - BRAND 087 OLYMPEA' },
  '336': { code: 'B157', dir: '42 - BRAND 336 MY WAY' },
  '188': { code: 'B158', dir: '43 - BRAND 188' },
  '012': { code: 'B008', dir: '44 - BRAND 012 LA VIE' },
  '214': { code: 'B159', dir: '45 - BRAND 214 INVICTUS VICTORY' },
  '387': { code: 'B160', dir: '47 - BRAND 387 MOSTWANTED' },
  '021': { code: 'B161', dir: '48 - BRAND 021 COCO' },
  '007': { code: 'B004', dir: '49 - BRAND 007 JADORE' },
  '238': { code: 'B118', dir: '50 - BRAND 238 IDOLE' },
  '136': { code: 'B074', dir: '51 - BRAND 136 SCANDAL' },
  '477': { code: 'B162', dir: '52 - BRAND 477' },
  '126': { code: 'B126', dir: '54 - BRAND CAROLINA HERRERA 126' },
  '329': { code: 'B163', dir: '55 - BRAND FAME 329' }
};

// 1. Atualizar brandPerfumesData
console.log('--- ATUALIZANDO BRAND PERFUMES DATA ---');
const updatedBrandPerfumes = [...brandPerfumes];

// Adicionar B163 se não existir
let b163 = updatedBrandPerfumes.find(p => p.code === 'B163');
if (!b163) {
  const fameDir = '55 - BRAND FAME 329';
  const fameImages = getWebpImagesForDir(fameDir);
  b163 = {
    code: 'B163',
    name: 'Perfume Brand Collection 329 Fame Couture 25ml - Mini Perfume Feminino',
    brand: 'Paco Rabanne',
    volume: '25ml',
    price: 79.9,
    gender: 'Feminino',
    image: fameImages[0] || '/perfumes/200.webp',
    images: fameImages,
    description: 'Miniatura de 25ml do icônico Fame de Paco Rabanne: manga suculenta, incenso delicado e jasmim luxuoso.',
    longDescription: 'Fame de Paco Rabanne celebra uma nova era de feminilidade luxuosa e irreverente. Esta miniatura de 25ml traz uma composição vanguardista com notas de manga refrescante, incenso puro e jasmim radiante, envoltos por sândalo cremoso e baunilha mineral. Perfeito para mulheres confiantes que deixam sua marca.',
    olfactoryFamily: 'Floral Amadeirado Almiscarado',
    inspiredBy: 'Paco Rabanne Fame / Fame Couture',
    projection: 'Marcante (2h)',
    duration: 'Longa duração (8h a 10h)',
    notes: ['Manga', 'Incenso', 'Jasmim', 'Sândalo', 'Baunilha'],
    topNotes: ['Manga', 'Bergamota'],
    heartNotes: ['Jasmim', 'Incenso'],
    baseNotes: ['Sândalo', 'Baunilha'],
    stock: 12,
    min_stock: 5,
    slug: 'brand-collection-329-fame-couture-25ml',
    categorySlugs: ['mini-perfumes-25ml', 'brand-collection', 'perfumes-femininos', 'colecao-nova'],
    tags: ['Lançamento', 'Novidade', 'Coleção Nova', 'Fotos Autorais', 'Mais Vendido']
  };
  updatedBrandPerfumes.push(b163);
  console.log('Adicionado novo produto B163: Brand 329 Fame Couture!');
}

// Aplicar fotos autorais aos itens da Brand Collection
let brandUpdatedCount = 0;
for (const [newCod, mapInfo] of Object.entries(productCodeMap)) {
  if (!mapInfo.code.startsWith('B')) continue;
  
  const idx = updatedBrandPerfumes.findIndex(p => p.code === mapInfo.code);
  if (idx !== -1) {
    const images = getWebpImagesForDir(mapInfo.dir);
    if (images.length > 0) {
      const p = updatedBrandPerfumes[idx];
      const catSlugs = Array.from(new Set([...(p.categorySlugs || []), 'colecao-nova']));
      const tags = Array.from(new Set([...(p.tags || []), 'Coleção Nova', 'Fotos Autorais']));
      
      updatedBrandPerfumes[idx] = {
        ...p,
        image: images[0],
        images: images,
        categorySlugs: catSlugs,
        tags: tags
      };
      brandUpdatedCount++;
    }
  }
}
console.log(`Atualizados ${brandUpdatedCount} produtos em brandPerfumesData.`);

fs.writeFileSync(
  path.resolve('src/brandPerfumesData.js'),
  `// Auto-generated & SEO-Protected Brand Perfumes Data\nexport const brandPerfumes = ${JSON.stringify(updatedBrandPerfumes, null, 2)};\n`
);

// 2. Atualizar perfumesData.js (Árabes e unificação com Brand)
console.log('--- ATUALIZANDO PERFUMES DATA (ÁRABES & GERAL) ---');
let arabicUpdatedCount = 0;

// Ler perfumesData.js atual para extrair os perfumes árabes puros
const arabicPerfumes = currentArabicPerfumes.filter(p => p.code.startsWith('A')).map(p => {
  const mapInfo = productCodeMap[p.code];
  if (mapInfo) {
    const images = getWebpImagesForDir(mapInfo.dir);
    if (images.length > 0) {
      const catSlugs = Array.from(new Set([...(p.categorySlugs || []), 'colecao-nova']));
      const tags = Array.from(new Set([...(p.tags || []), 'Coleção Nova', 'Fotos Autorais']));
      arabicUpdatedCount++;
      return {
        ...p,
        image: images[0],
        images: images,
        categorySlugs: catSlugs,
        tags: tags
      };
    }
  }
  return p;
});

console.log(`Atualizados ${arabicUpdatedCount} produtos árabes em perfumesData.`);

// Gerar perfumesData.js
const perfumesDataCode = `// Catálogo Completo Snack Store BH - Unificação Árabes + Brand Collection
import { brandPerfumes } from './brandPerfumesData.js';

export const arabicPerfumes = ${JSON.stringify(arabicPerfumes, null, 2)};

export const perfumes = [
  ...arabicPerfumes,
  ...brandPerfumes
];
`;

fs.writeFileSync(path.resolve('src/perfumesData.js'), perfumesDataCode);
console.log('src/perfumesData.js gravado com sucesso!');

// 3. Gerar CSVs atualizados
console.log('--- GERANDO CSVS ATUALIZADOS ---');
const allPerfumes = [...arabicPerfumes, ...updatedBrandPerfumes];
const colecaoNova = allPerfumes.filter(p => p.categorySlugs?.includes('colecao-nova') || p.tags?.includes('Coleção Nova'));

console.log(`Total geral de produtos: ${allPerfumes.length}`);
console.log(`Total de produtos na Coleção Nova com fotos autorais: ${colecaoNova.length}`);

// CSV Coleção Nova
let csvColecaoNova = "SKU,Codigo,Nome,Marca,Volume,PrecoVarejo,PrecoAtacado,Estoque,Genero,Inspiracao,ImagemPrincipal,CarrosselImagens,Categorias,Tags,SlugURL\n";
colecaoNova.forEach(p => {
  const imgsStr = (p.images || [p.image]).join(';');
  const catsStr = (p.categorySlugs || []).join(';');
  const tagsStr = (p.tags || []).join(';');
  csvColecaoNova += `"${p.code}","${p.code}","${(p.name||'').replace(/"/g, '""')}","${p.brand||''}","${p.volume||'25ml'}",${p.price||0},${p.wholesale_price||0},${p.stock||10},"${p.gender||''}","${(p.inspiredBy||'').replace(/"/g, '""')}","${p.image||''}","${imgsStr}","${catsStr}","${tagsStr}","https://snackstorebh.com.br/produto/${p.slug}/"\n`;
});
fs.writeFileSync(path.resolve('public/catalogo_colecao_nova_snack_store.csv'), '\uFEFF' + csvColecaoNova);

// CSV Completo da Loja
let csvCompleto = "SKU,Codigo,Nome,Marca,Volume,PrecoVarejo,PrecoAtacado,Estoque,Genero,Inspiracao,ImagemPrincipal,CarrosselImagens,Categorias,Tags,SlugURL\n";
allPerfumes.forEach(p => {
  const imgsStr = (p.images || [p.image]).join(';');
  const catsStr = (p.categorySlugs || []).join(';');
  const tagsStr = (p.tags || []).join(';');
  csvCompleto += `"${p.code}","${p.code}","${(p.name||'').replace(/"/g, '""')}","${p.brand||''}","${p.volume||'25ml'}",${p.price||0},${p.wholesale_price||0},${p.stock||10},"${p.gender||''}","${(p.inspiredBy||'').replace(/"/g, '""')}","${p.image||''}","${imgsStr}","${catsStr}","${tagsStr}","https://snackstorebh.com.br/produto/${p.slug}/"\n`;
});
fs.writeFileSync(path.resolve('public/catalogo_completo_snack_store_2026.csv'), '\uFEFF' + csvCompleto);

console.log('✅ CSVs gerados com sucesso em public/ !');
