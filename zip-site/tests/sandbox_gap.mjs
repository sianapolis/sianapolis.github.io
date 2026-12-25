// Does the headline result (pooled exposure recovers pi far better than independent Beta priors) survive at sandbox sizes?
import { generate, caviGen, gibbsGen, runSync, mse } from '../site/engine/index.js';
const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length;
for (const [U, I, K] of [[30, 100, 8], [40, 150, 15], [60, 200, 20]]) {
  const ind = { CAVI: [], Gibbs: [] }, pool = { CAVI: [], Gibbs: [] }; const t0 = performance.now();
  for (let s = 0; s < 6; s++) {
    const g = generate('ZIPHPF_Pooled', U, I, K, 100 + s);
    ind.CAVI.push(mse(g.pi, runSync(caviGen('ZIPHPF', g.Y, U, I, K, { maxIter: 300, seed: s })).pi));
    pool.CAVI.push(mse(g.pi, runSync(caviGen('ZIPHPF_Pooled', g.Y, U, I, K, { maxIter: 300, seed: s })).pi));
    if (U * I * K <= 90000) {
      ind.Gibbs.push(mse(g.pi, runSync(gibbsGen('ZIPHPF', g.Y, U, I, K, s, { burn: 100, keep: 100 })).pi));
      pool.Gibbs.push(mse(g.pi, runSync(gibbsGen('ZIPHPF_Pooled', g.Y, U, I, K, s, { burn: 100, keep: 100 })).pi));
    }
  }
  const line = (a) => ind[a].length ? `${a}: independent ${mean(ind[a]).toFixed(4)}  pooled ${mean(pool[a]).toFixed(4)}  ratio ${(mean(ind[a]) / mean(pool[a])).toFixed(1)}x` : `${a}: (above Gibbs cap, skipped)`;
  console.log(`${U}x${I}x${K} (6 seeds, ${((performance.now() - t0) / 1000).toFixed(0)} s)  ${line('CAVI')}   ${line('Gibbs')}`);
}
