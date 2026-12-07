import fs from 'fs';
import path from 'path';
import { perfumes } from '../src/perfumesData.js';

const newCatalogPath = 'C:\\Users\\User\\Downloads\\Catalogo Novo Snack Store BH-20261013T151552Z-1-001\\Catalogo Novo Snack Store BH\\produtos_data.js';
const rawContent = fs.readFileSync(newCatalogPath, 'utf8');
const func = new Function(rawContent + '; return SNACK_WHATSAPP_PRODUCTS;');
const newProds = func();

console.log('Total items in new catalog:', newProds.length);

const matched = [];
const unmatched = [];

newProds.forEach(np => {
  const code = np.cod?.trim();
  let found = perfumes.find(p => p.code?.toLowerCase() === code.toLowerCase());

  if (!found && code) {
    // Check if code is purely digits like '005', '007', '157'
    const num = parseInt(code, 10);
    if (!isNaN(num)) {
      found = perfumes.find(p => {
        const m = p.name?.match(/Brand\s*(?:Collection)?\s*(\d+)/i);
        if (m && parseInt(m[1], 10) === num) return true;
        // Also check if p.code is like 'B' + pad3(num)
        const bCode = 'B' + String(num).padStart(3, '0');
        if (p.code === bCode) return true;
        return false;
      });
    }
  }

  // Also check by inspiredBy or ref
  if (!found && np.ref) {
    const refClean = np.ref.toLowerCase().split('/')[0].trim();
    found = perfumes.find(p => {
      const pRef = (p.inspiredBy || p.name || '').toLowerCase();
      return pRef.includes(refClean) || refClean.includes(pRef);
    });
  }

  if (found) {
    matched.push({
      newId: np.id,
      newCod: np.cod,
      newName: np.name,
      newRef: np.ref,
      matchedCode: found.code,
      matchedName: found.name,
      matchedSlug: found.slug,
      matchedImages: found.images?.length || 1,
      dirName: np.dirName,
      imgCount: np.images?.length || 0
    });
  } else {
    unmatched.push({
      newId: np.id,
      newCod: np.cod,
      newName: np.name,
      newRef: np.ref,
      dirName: np.dirName,
      imgCount: np.images?.length || 0
    });
  }
});

console.log('Matched existing products:', matched.length);
console.log('Unmatched products:', unmatched.length);
console.log('\nMatched details:');
matched.forEach(m => console.log(`[MATCH] ${m.newCod} -> Store Code: ${m.matchedCode} (${m.matchedSlug}) | ${m.dirName} (${m.imgCount} imgs)`));

console.log('\nUnmatched details:');
unmatched.forEach(u => console.log(`[NEW SKU] ${u.newCod} - ${u.newName} (Ref: ${u.ref}) | ${u.dirName} (${u.imgCount} imgs)`));
