// (1) CAVI: JS vs the original Python on identical data. (2) Gibbs: JS vs Python summary statistics over seeds.
import fs from 'fs';
import { MODELS, caviGen, gibbsGen, runSync, lambdaOf, logLambdaMetrics, mse } from '../site/engine/index.js';
let fails = 0;
const report = (n, ok, d) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${d}`); };
const maxRel = (a, b) => { let m = 0; for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]) / (Math.abs(b[i]) + 1e-12)); return m; };
const meanSd = (x) => { const m = x.reduce((a, b) => a + b, 0) / x.length; return [m, Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, x.length - 1))]; };

console.log('--- CAVI parity (same data, 60 fixed iterations, then the dissertation stopping rule)');
for (const m of MODELS) {
  const d = JSON.parse(fs.readFileSync(`tests/fixtures/data_${m}.json`)), py = JSON.parse(fs.readFileSync(`tests/fixtures/py_${m}.json`));
  const { U, I, K } = d, Y = Float64Array.from(d.Y);
  const init = { Theta: Float64Array.from(py.init.Theta), B: Float64Array.from(py.init.B) };
  const f = runSync(caviGen(m, Y, U, I, K, { maxIter: 60, tol: -1, init }));
  const eT = maxRel(f.Theta, py.fixed.Theta), eB = maxRel(f.B, py.fixed.B);
  const eP = f.pi ? maxRel(f.pi, py.fixed.pi) : 0;
  const eTr = maxRel(f.trace, py.fixed.trace);
  report(`${m} fixed-60`, Math.max(eT, eB, eP, eTr) < 1e-6, `max rel diff: Theta ${eT.toExponential(1)} B ${eB.toExponential(1)} pi ${eP.toExponential(1)} trace ${eTr.toExponential(1)}`);
  // Same perturbed start on both sides, so everything should match; the stopping iteration is reported as info.
  // (Originally NOT compared: on a plateau, 1e-8 floating-point differences shift the escape
  // iteration (verified on the seed-42 PF data, where Python itself gives 258 iterations and R2 0.430).
  // What must agree is where the algorithm ends up: the same fixed point, and the same quality vs the truth.)
  const lamT = Float64Array.from(d.lambda);
  const g = runSync(caviGen(m, Y, U, I, K, { maxIter: 600, tol: -1, init }));
  const Lj = lambdaOf(g), Lp = Float64Array.from(py.fixed600.lam);
  const dl = []; for (let i = 0; i < Lj.length; i++) dl.push(Math.abs(Math.log(Lj[i] + 1e-300) - Math.log(Lp[i] + 1e-300)));
  dl.sort((a, b) => a - b);
  const med = dl[dl.length >> 1], p99 = dl[Math.floor(dl.length * 0.99)];
  const r2j = logLambdaMetrics(lamT, Lj).r2, r2p = logLambdaMetrics(lamT, Lp).r2;
  report(`${m} fixed point (600 its)`, Math.abs(r2j - r2p) < 1e-3 && med < 1e-3, `|dlog lambda| median ${med.toExponential(1)}, 99th pct ${p99.toExponential(1)}; R2 vs truth js ${r2j.toFixed(4)} py ${r2p.toFixed(4)}`);
  const gd = runSync(caviGen(m, Y, U, I, K, { maxIter: 500, tol: 1e-4, init }));
  console.log(`      (info) default stop: js ${gd.nIter} iterations, R2 ${logLambdaMetrics(lamT, lambdaOf(gd)).r2.toFixed(3)}; python ${py.default.n_iter} iterations`);
}

console.log('\n--- Gibbs: JS vs Python summary stats over seeds (same data; difference must be within Monte Carlo error)');
const NS = 6;
for (const m of MODELS) {
  const d = JSON.parse(fs.readFileSync(`tests/fixtures/data_${m}.json`)), py = JSON.parse(fs.readFileSync(`tests/fixtures/py_${m}.json`));
  const { U, I, K } = d, Y = Float64Array.from(d.Y), lam = Float64Array.from(d.lambda), pit = d.pi ? Float64Array.from(d.pi) : null;
  const js = { log_r2: [], lam_mse: [], pi_mse: [] };
  for (let s = 0; s < NS; s++) {
    const f = runSync(gibbsGen(m, Y, U, I, K, 5000 + s, { burn: 150, keep: 100 }));
    const L = lambdaOf(f);
    js.log_r2.push(logLambdaMetrics(lam, L).r2); js.lam_mse.push(mse(lam, L));
    if (pit && f.pi) js.pi_mse.push(mse(pit, f.pi));
  }
  for (const key of ['log_r2', 'lam_mse', 'pi_mse']) {
    if (!js[key].length) continue;
    const [mj, sj] = meanSd(js[key]), [mp, sp] = meanSd(py.gibbs.map((r) => r[key]));
    const se = Math.sqrt(sj * sj / NS + sp * sp / py.gibbs.length);
    const tol = 3.5 * se + 0.02 * Math.abs(mp) + 1e-6;
    report(`${m} Gibbs ${key}`, Math.abs(mj - mp) < tol, `js ${mj.toFixed(4)}±${sj.toFixed(4)}  py ${mp.toFixed(4)}±${sp.toFixed(4)}`);
  }
}
console.log(fails ? `\n${fails} FAILED` : '\nall parity tests passed');
process.exit(fails ? 1 : 0);
