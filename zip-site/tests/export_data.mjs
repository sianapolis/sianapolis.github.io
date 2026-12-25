// Generate small datasets with the JS generator so Python and JS fit IDENTICAL data.
import fs from 'fs';
import { generate, MODELS } from '../site/engine/index.js';
const U = 30, I = 100, K = 10;
fs.mkdirSync('tests/fixtures', { recursive: true });
for (const m of MODELS) {
  const g = generate(m, U, I, K, 2026);
  fs.writeFileSync(`tests/fixtures/data_${m}.json`, JSON.stringify({ model: m, U, I, K, Y: Array.from(g.Y), lambda: Array.from(g.lambda), pi: g.pi ? Array.from(g.pi) : null }));
}
console.log('exported', MODELS.join(', '));
