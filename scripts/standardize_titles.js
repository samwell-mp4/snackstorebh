import fs from 'fs';
import path from 'path';
import { brandPerfumes } from '../src/brandPerfumesData.js';
import { arabicPerfumes } from '../src/perfumesData.js';

console.log('=== PADRONIZAÇÃO CIRÚRGICA DE TÍTULOS E MARCAS (SEO 100% SEGURO) ===');

// Mapeamento específico para os que tinham marca direta no título
const brandDirectReplacements = {
  'B010': { num: '083', inspiration: 'Miss Dior' },
  'B012': { num: '037', inspiration: 'Hugo Boss Just Different' },
  'B013': { num: '021', inspiration: 'Coco Mademoiselle' },
  'B015': { num: '026', inspiration: 'Versace Bright Crystal' },
  'B016': { num: '022', inspiration: 'Dior Hypnotic Poison' },
  'B017': { num: '028', inspiration: 'Hugo Boss Hugo Verde' },
  'B018': { num: '035', inspiration: 'Versace Bright Crystal Absolu' },
  'B029': { num: '', inspiration: 'Dior Addict' },
  'B033': { num: '', inspiration: 'Narciso Rodriguez For Her' },
  'B034': { num: '', inspiration: 'Dior Addict 2' },
  'B037': { num: '', inspiration: 'Elie Saab Le Parfum' },
  'B039': { num: '066', inspiration: 'Silver Scent Intense' },
  'B041': { num: '070', inspiration: 'Bleu de Chanel' },
  'B047': { num: '', inspiration: 'Montblanc Legend Spirit' },
  'B050': { num: '087', inspiration: 'Olympéa' },
  'B051': { num: '', inspiration: 'Calvin Klein Euphoria Men' },
  'B056': { num: '', inspiration: 'Elie Saab Le Parfum in White' },
  'B058': { num: '', inspiration: "YSL La Nuit de L'Homme" },
  'B061': { num: '105', inspiration: 'Lady Million' },
  'B065': { num: '', inspiration: 'Narciso Rodriguez Fleur Musc' },
  'B066': { num: '', inspiration: 'Guerlain Mon Guerlain' },
  'B067': { num: '', inspiration: "Miu Miu L'Eau Bleue" },
  'B068': { num: '115', inspiration: 'Miu Miu' },
  'B074': { num: '136', inspiration: 'Scandal Jean Paul' },
  'B079': { num: '', inspiration: 'Dior Homme Cologne' },
  'B080': { num: '', inspiration: 'Tom Ford Mandarino di Amalfi' },
  'B081': { num: '', inspiration: 'Creed Royal Oud' },
  'B084': { num: '', inspiration: 'Bvlgari Jasmin Noir' },
  'B085': { num: '', inspiration: 'Bvlgari Pour Femme' },
  'B086': { num: '361', inspiration: 'Libre YSL' },
  'B087': { num: '', inspiration: 'Bvlgari Aqva Pour Homme' },
  'B096': { num: '', inspiration: 'Elie Saab Le Parfum Intense' },
  'B101': { num: '', inspiration: 'Montblanc Legend Night' },
  'B103': { num: '', inspiration: "Lanvin Éclat d'Arpège" },
  'B106': { num: '', inspiration: 'Bvlgari Aqva Amara' },
  'B107': { num: '', inspiration: 'Bvlgari Splendida Magnolia' },
  'B108': { num: '', inspiration: 'Bvlgari Rose Essentielle' },
  'B110': { num: '', inspiration: 'Bvlgari Wood Essence' },
  'B112': { num: '', inspiration: 'Lacoste Pour Femme' },
  'B117': { num: '', inspiration: 'Bvlgari Rose Goldea' },
  'B118': { num: '238', inspiration: 'Idôle Lancôme' },
  'B122': { num: '', inspiration: 'Guerlain Santal Royal' },
  'B126': { num: '126', inspiration: 'Good Girl' },
  'B127': { num: '', inspiration: 'Gucci Guilty Absolute' },
  'B128': { num: '', inspiration: "Lacoste L'Homme" },
  'B129': { num: '', inspiration: 'Versace Dylan Blue' },
  'B131': { num: '', inspiration: 'Chanel Chance Eau Fraîche' },
  'B133': { num: '', inspiration: 'Guerlain Aqua Allegoria' }
};

// 1. Processar Brand Collection
const updatedBrandPerfumes = brandPerfumes.map(p => {
  let newName = p.name;
  let inspired = p.inspiredBy;
  const genderSuffix = p.gender ? `Mini Perfume ${p.gender}` : 'Mini Perfume 25ml';

  // Se tem substituição específica de marca direta
  if (brandDirectReplacements[p.code]) {
    const rep = brandDirectReplacements[p.code];
    inspired = rep.inspiration;
    if (rep.num) {
      newName = `Perfume Brand Collection ${rep.num} Inspiração ${rep.inspiration} 25ml - ${genderSuffix}`;
    } else {
      newName = `Perfume Brand Collection Inspiração ${rep.inspiration} 25ml - ${genderSuffix}`;
    }
  } else {
    // Verificar se já tem formato padrão "Perfume Brand Collection [NUM] ..."
    const numMatch = p.name.match(/Brand (?:Collection )?(\d+[a-z]?)/i);
    if (numMatch) {
      const num = numMatch[1];
      // Limpar nome da inspiração
      let rawInspiration = p.name
        .replace(/^Perfume Brand (?:Collection )?\d+[a-z]?\s*/i, '')
        .replace(/^Inspiração\s*/i, '')
        .replace(/25ml.*/i, '')
        .trim();
      
      if (!rawInspiration && p.inspiredBy) {
        rawInspiration = p.inspiredBy;
      }
      if (rawInspiration) {
        newName = `Perfume Brand Collection ${num} Inspiração ${rawInspiration} 25ml - ${genderSuffix}`;
        if (!p.inspiredBy || p.inspiredBy === 'Fragrância Original') {
          inspired = rawInspiration;
        }
      }
    }
  }

  // Garantir que a marca institucional é Brand Collection
  return {
    ...p,
    name: newName,
    brand: 'Brand Collection',
    inspiredBy: (inspired && inspired !== 'Fragrância Original') ? inspired : (p.inspiredBy || 'Fragrância Importada')
  };
});

// 2. Processar Árabes
const updatedArabicPerfumes = arabicPerfumes.map(p => {
  let cleanName = p.name
    .replace(/^Perfume\s+(?:Lattafa|Armaf|Afnan|Arabic)\s+/i, '')
    .replace(/^Perfume\s+Árabe\s+[A-Z0-9]+\s+/i, '')
    .replace(/^Perfume\s+Árabe\s+/i, '')
    .replace(/25ml.*/i, '')
    .trim();

  // Limpar prefixo de código se tiver ficado
  cleanName = cleanName.replace(/^[A-Z0-9]+\s*-\s*/, '').replace(/^[A-Z0-9]+\s+/, '').trim();

  const genderSuffix = p.gender ? `Mini Perfume ${p.gender}` : 'Mini Perfume 25ml';
  const newName = `Perfume Árabe ${p.code} ${cleanName} 25ml - ${genderSuffix}`;

  return {
    ...p,
    name: newName,
    brand: 'Arabic Collection'
  };
});

console.log('--- AMOSTRA DE NOMES BRAND COLLECTION ATUALIZADOS ---');
updatedBrandPerfumes.slice(0, 15).forEach(p => console.log(`[${p.code}] ${p.name}`));

console.log('\n--- AMOSTRA DE NOMES ÁRABES ATUALIZADOS ---');
updatedArabicPerfumes.slice(0, 15).forEach(p => console.log(`[${p.code}] ${p.name}`));

// 3. Gravar brandPerfumesData.js
fs.writeFileSync(
  path.resolve('src/brandPerfumesData.js'),
  `// Auto-generated & SEO-Protected Brand Perfumes Data\nexport const brandPerfumes = ${JSON.stringify(updatedBrandPerfumes, null, 2)};\n`
);

// 4. Gravar perfumesData.js
const perfumesDataCode = `// Catálogo Completo Snack Store BH - Unificação Árabes + Brand Collection
import { brandPerfumes } from './brandPerfumesData.js';

export const arabicPerfumes = ${JSON.stringify(updatedArabicPerfumes, null, 2)};

export const perfumes = [
  ...arabicPerfumes,
  ...brandPerfumes
];
`;

fs.writeFileSync(path.resolve('src/perfumesData.js'), perfumesDataCode);

// 5. Atualizar CSVs
const allPerfumes = [...updatedArabicPerfumes, ...updatedBrandPerfumes];
const colecaoNova = allPerfumes.filter(p => p.categorySlugs?.includes('colecao-nova') || p.tags?.includes('Coleção Nova'));

// CSV Coleção Nova
let csvColecaoNova = "SKU,Codigo,Nome,Marca,Volume,PrecoVarejo,PrecoAtacado,Estoque,Genero,Inspiracao,ImagemPrincipal,CarrosselImagens,Categorias,Tags,SlugURL\n";
colecaoNova.forEach(p => {
  const imgsStr = (p.images || [p.image]).join(';');
  const catsStr = (p.categorySlugs || []).join(';');
  const tagsStr = (p.tags || []).join(';');
  csvColecaoNova += `"${p.code}","${p.code}","${(p.name||'').replace(/"/g, '""')}","${p.brand||''}","${p.volume||'25ml'}",${p.price||0},${p.wholesale_price||0},${p.stock||10},"${p.gender||''}","${(p.inspiredBy||'').replace(/"/g, '""')}","${p.image||''}","${imgsStr}","${catsStr}","${tagsStr}","https://snackstorebh.com.br/produto/${p.slug}/"\n`;
});
fs.writeFileSync(path.resolve('public/catalogo_colecao_nova_snack_store.csv'), '\uFEFF' + csvColecaoNova);

// CSV Completo
let csvCompleto = "SKU,Codigo,Nome,Marca,Volume,PrecoVarejo,PrecoAtacado,Estoque,Genero,Inspiracao,ImagemPrincipal,CarrosselImagens,Categorias,Tags,SlugURL\n";
allPerfumes.forEach(p => {
  const imgsStr = (p.images || [p.image]).join(';');
  const catsStr = (p.categorySlugs || []).join(';');
  const tagsStr = (p.tags || []).join(';');
  csvCompleto += `"${p.code}","${p.code}","${(p.name||'').replace(/"/g, '""')}","${p.brand||''}","${p.volume||'25ml'}",${p.price||0},${p.wholesale_price||0},${p.stock||10},"${p.gender||''}","${(p.inspiredBy||'').replace(/"/g, '""')}","${p.image||''}","${imgsStr}","${catsStr}","${tagsStr}","https://snackstorebh.com.br/produto/${p.slug}/"\n`;
});
fs.writeFileSync(path.resolve('public/catalogo_completo_snack_store_2026.csv'), '\uFEFF' + csvCompleto);

console.log('✅ Catálogo, arquivos JS e planilhas CSV atualizados com sucesso!');
