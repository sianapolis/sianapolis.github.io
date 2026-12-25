// ms per iteration for every model x algorithm x size (Node/V8). Phones are typically 2-4x slower.
import { MODELS, generate, caviGen, gibbsGen, runSync } from '../site/engine/index.js';
const sizes = [[20, 80, 8], [40, 150, 15], [60, 200, 20], [100, 500, 50]];
const rows = [];
for (const [U, I, K] of sizes) {
  for (const m of MODELS) {
    const g = generate(m, U, I, K, 1);
    const nC = U * I * K > 2e6 ? 5 : 30, nG = U * I * K > 2e6 ? 2 : 10;
    let t = performance.now(); runSync(caviGen(m, g.Y, U, I, K, { maxIter: nC, tol: -1 })); const cavi = (performance.now() - t) / nC;
    t = performance.now(); runSync(gibbsGen(m, g.Y, U, I, K, 1, { burn: 1, keep: nG })); const gibbs = (performance.now() - t) / (nG + 1);
    rows.push({ size: `U=${U} I=${I} K=${K}`, model: m, cavi_ms_per_iter: +cavi.toFixed(2), gibbs_ms_per_iter: +gibbs.toFixed(2) });
  }
}
console.table(rows);
