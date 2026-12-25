import { RNG } from '../site/engine/rng.js';
import { digamma, expit } from '../site/engine/special.js';

let fails = 0;
const report = (name, ok, detail) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${detail}`); };

function moments(draw, N) {
  let s = 0, s2 = 0, s3 = 0, s4 = 0;
  for (let i = 0; i < N; i++) { const x = draw(); s += x; s2 += x * x; }
  const m = s / N, v = s2 / N - m * m;
  return [m, v];
}
// Mean within 5 standard errors, variance within 4%.
function check(name, draw, mean, variance, N = 300000) {
  const [m, v] = moments(draw, N);
  const se = Math.sqrt(variance / N);
  const okM = Math.abs(m - mean) < 5 * se + 1e-12, okV = Math.abs(v / variance - 1) < 0.04;
  report(name, okM && okV, `mean ${m.toFixed(4)} (exp ${mean.toFixed(4)})  var ${v.toFixed(4)} (exp ${variance.toFixed(4)})`);
}

const r = new RNG(123);
check('normal(0,1)', () => r.normal(), 0, 1);
check('gamma(0.3,1)', () => r.gamma(0.3, 1), 0.3, 0.3);
check('gamma(5,rate 2)', () => r.gamma(5, 2), 2.5, 1.25);
check('beta(2,3)', () => r.beta(2, 3), 0.4, 0.04);
for (const lam of [0.5, 9, 15, 200]) check(`poisson(${lam})`, () => r.poisson(lam), lam, lam);
check('binomial(10,0.3)', () => r.binomial(10, 0.3), 3, 2.1);
check('binomial(100,0.3)', () => r.binomial(100, 0.3), 30, 21);
check('binomial(1000,0.9)', () => r.binomial(1000, 0.9), 900, 90);

// Multinomial: counts sum to n; means = n * p.
{
  const w = new Float64Array([1, 2, 3, 4]), out = new Float64Array(4), acc = new Float64Array(4);
  const N = 100000; let ok = true;
  for (let i = 0; i < N; i++) { r.multinomial(50, w, 0, 4, out); let s = 0; for (let k = 0; k < 4; k++) { s += out[k]; acc[k] += out[k]; } if (s !== 50) ok = false; }
  const dev = Array.from(acc, (a, k) => Math.abs(a / N - 50 * w[k] / 10));
  report('multinomial(50,[.1,.2,.3,.4])', ok && Math.max(...dev) < 0.1, `sums ok=${ok}, max mean dev ${Math.max(...dev).toFixed(4)}`);
}

// Digamma against known values.
report('digamma', Math.abs(digamma(1) + 0.5772156649015329) < 1e-10 && Math.abs(digamma(2.5) - 0.7031566406452432) < 1e-10, `psi(1)=${digamma(1).toFixed(12)} psi(2.5)=${digamma(2.5).toFixed(12)}`);

// Polya-Gamma PG(1,z): E = tanh(z/2)/(2z), Var = (sinh z - z) / (4 z^3 cosh^2(z/2)); z=0 -> 1/4, 1/24.
for (const z of [0, 0.5, -2, 5, 12]) {
  const mean = z === 0 ? 0.25 : Math.tanh(z / 2) / (2 * z);
  const v = z === 0 ? 1 / 24 : (Math.sinh(z) - z) / (4 * z ** 3 * Math.cosh(z / 2) ** 2);
  check(`PG(1, ${z})`, () => r.polyaGamma1(z), mean, v, 400000);
}
// Cross-check against the polyagamma package (moments produced by Python).
import fs from 'fs';
if (fs.existsSync('tests/fixtures/pg_python_moments.json')) {
  const ref = JSON.parse(fs.readFileSync('tests/fixtures/pg_python_moments.json'));
  for (const [z, [m, v]] of Object.entries(ref)) {
    const [mj, vj] = moments(() => r.polyaGamma1(+z), 400000);
    report(`PG(1, ${z}) vs python package`, Math.abs(mj - m) < 5 * Math.sqrt(v / 400000) * Math.SQRT2 && Math.abs(vj / v - 1) < 0.05,
      `js ${mj.toFixed(5)}/${vj.toFixed(6)}  py ${m.toFixed(5)}/${v.toFixed(6)}`);
  }
}
// Determinism.
{ const a = new RNG(7), b = new RNG(7); let same = true; for (let i = 0; i < 100; i++) if (a.uniform() !== b.uniform()) same = false;
  report('same seed -> same stream', same, ''); }
console.log(fails ? `\n${fails} FAILED` : '\nall sampler tests passed');
process.exit(fails ? 1 : 0);
