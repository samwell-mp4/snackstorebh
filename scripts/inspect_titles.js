import { brandPerfumes } from '../src/brandPerfumesData.js';
import { arabicPerfumes } from '../src/perfumesData.js';

console.log('=== ARABIC PERFUMES (Total: ' + arabicPerfumes.length + ') ===');
arabicPerfumes.forEach(p => {
  console.log(`[${p.code}] Current: "${p.name}" | Brand: "${p.brand}"`);
});

console.log('\n=== BRAND PERFUMES SAMPLES (Total: ' + brandPerfumes.length + ') ===');
brandPerfumes.slice(0, 30).forEach(p => {
  console.log(`[${p.code}] Current: "${p.name}" | Brand: "${p.brand}" | Inspired: "${p.inspiredBy}"`);
});
