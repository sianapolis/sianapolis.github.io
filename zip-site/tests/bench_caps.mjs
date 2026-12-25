import { MODELS, generate, caviGen, gibbsGen, runSync } from '../site/engine/index.js';
const med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
const sizes = [[30, 100, 10], [40, 150, 15], [60, 200, 20]];
const out = [];
for (const [U, I, K] of sizes) for (const m of MODELS) {
  const g = generate(m, U, I, K, 3);
  runSync(caviGen(m, g.Y, U, I, K, { maxIter: 30, tol: -1 })); runSync(gibbsGen(m, g.Y, U, I, K, 1, { burn: 5, keep: 5 }));   // warm-up
  const c = [], gb = [];
  for (let r = 0; r < 3; r++) {
    let t = performance.now(); runSync(caviGen(m, g.Y, U, I, K, { maxIter: 100, tol: -1 })); c.push((performance.now() - t) / 100);
    t = performance.now(); runSync(gibbsGen(m, g.Y, U, I, K, 1 + r, { burn: 30, keep: 30 })); gb.push((performance.now() - t) / 60);
  }
  const unit = U * I * K;
  out.push({ size: `${U}x${I}x${K}`, model: m, cavi_ms_it: +med(c).toFixed(2), cavi_ns_unit: +(med(c) * 1e6 / unit).toFixed(1), gibbs_ms_it: +med(gb).toFixed(2), gibbs_ns_unit: +(med(gb) * 1e6 / unit).toFixed(1) });
}
console.table(out);
