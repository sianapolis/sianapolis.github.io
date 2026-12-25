// PF, HPF, ZIP-MF, ZIP-HPF and ZIP-HPF-Pooled: data generators, CAVI and Gibbs.
// Ported line-by-line from simulation.py so results are comparable. Row-major Float64Arrays throughout:
// Theta (U*K), B (I*K), Y and all per-cell matrices (U*I).
import { RNG } from './rng.js';
import { expit, digamma } from './special.js';

export const MODELS = ['PF', 'HPF', 'ZIPMF', 'ZIPHPF', 'ZIPHPF_Pooled'];
export const MODEL_LABELS = { PF: 'PF', HPF: 'HPF', ZIPMF: 'ZIP-MF', ZIPHPF: 'ZIP-HPF', ZIPHPF_Pooled: 'ZIP-HPF Pooled' };
const isHier = (m) => m === 'HPF' || m === 'ZIPHPF' || m === 'ZIPHPF_Pooled';
const gateOf = (m) => (m === 'ZIPMF' || m === 'ZIPHPF' ? 'beta' : m === 'ZIPHPF_Pooled' ? 'pooled' : 'none');

export const DEFAULT_PARAMS = {
  atheta0: 0.3, btheta0: 1.0, abeta0: 0.3, bbeta0: 1.0,
  api0: 2, bpi0: 3,
  atheta_prime: 3.0, abeta_prime: 3.0, btheta_prime: 1.0, bbeta_prime: 1.0,
  sigmac2: 1.0, sigmad2: 1.0,
};
const P = (p) => ({ ...DEFAULT_PARAMS, ...(p || {}) });

// ---------------------------------------------------------------- helpers
function matABt(A, B, n, m, K, out) {                    // out(n x m) = A(n x K) B(m x K)^T
  for (let i = 0; i < n; i++) {
    const ia = i * K;
    for (let j = 0; j < m; j++) {
      const jb = j * K; let s = 0;
      for (let k = 0; k < K; k++) s += A[ia + k] * B[jb + k];
      out[i * m + j] = s;
    }
  }
}
function colSums(A, n, K) { const o = new Float64Array(K); for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) o[k] += A[i * K + k]; return o; }
function rowSums(A, n, K) { const o = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < K; k++) s += A[i * K + k]; o[i] = s; } return o; }
function nonzeroCells(Y, U, I) {
  const u = [], i = []; 
  for (let a = 0; a < U; a++) for (let b = 0; b < I; b++) if (Y[a * I + b] > 0) { u.push(a); i.push(b); }
  return { u: Int32Array.from(u), i: Int32Array.from(i), n: u.length };
}

// ---------------------------------------------------------------- data generation
export function generate(model, U, I, K, seed, params) {
  const p = P(params), rng = new RNG(seed);
  const hier = isHier(model), gate = gateOf(model);
  const Theta = new Float64Array(U * K), B = new Float64Array(I * K);
  let r = null, v = null;
  if (hier) {
    r = Float64Array.from({ length: U }, () => rng.gamma(p.atheta_prime, p.atheta_prime / p.btheta_prime));
    v = Float64Array.from({ length: I }, () => rng.gamma(p.abeta_prime, p.abeta_prime / p.bbeta_prime));
  }
  for (let u = 0; u < U; u++) for (let k = 0; k < K; k++) Theta[u * K + k] = rng.gamma(p.atheta0, hier ? r[u] : p.btheta0);
  for (let i = 0; i < I; i++) for (let k = 0; k < K; k++) B[i * K + k] = rng.gamma(p.abeta0, hier ? v[i] : p.bbeta0);
  let pi = null, c = null, d = null;
  if (gate === 'beta') { pi = new Float64Array(U * I); for (let a = 0; a < U * I; a++) pi[a] = rng.beta(p.api0, p.bpi0); }
  if (gate === 'pooled') {
    c = Float64Array.from({ length: U }, () => rng.normal(0, Math.sqrt(p.sigmac2)));
    d = Float64Array.from({ length: I }, () => rng.normal(0, Math.sqrt(p.sigmad2)));
    pi = new Float64Array(U * I);
    for (let a = 0; a < U; a++) for (let b = 0; b < I; b++) pi[a * I + b] = expit(c[a] + d[b]);
  }
  const lambda = new Float64Array(U * I); matABt(Theta, B, U, I, K, lambda);
  const Y = new Float64Array(U * I), Z = new Uint8Array(U * I);        // Z = 1: exposed (Poisson process active)
  for (let a = 0; a < U * I; a++) {
    const exposed = pi === null ? 1 : rng.bernoulli(pi[a]);
    Z[a] = exposed;
    Y[a] = exposed ? rng.poisson(lambda[a]) : 0;
  }
  return { Y, Z, Theta, B, pi, c, d, r, v, lambda, U, I, K };
}

// ---------------------------------------------------------------- CAVI
// Generator: yields {iter, trace, change} per iteration; returns the fit. Use runSync() or step it yourself.
export function* caviGen(model, Y, U, I, K, opts = {}) {
  const p = P(opts.params), maxIter = opts.maxIter ?? 500, tol = opts.tol ?? 1e-4;
  const hier = isHier(model), gate = gateOf(model);
  const { atheta0, btheta0, abeta0, bbeta0, api0, bpi0, atheta_prime: aTp, abeta_prime: aBp,
    btheta_prime: bTp, bbeta_prime: bBp, sigmac2, sigmad2 } = p;
  const UI = U * I;
  // Initial means. simulation.py starts every factor identical; in exact arithmetic the K factors then never
  // separate, and only floating-point noise breaks the tie (non-reproducible, and a JS port never breaks it).
  // Default here: x(1 + 0.1*U(0,1)), seeded, as in zip-library. init: 'perturbed' | 'symmetric' | {Theta, B}.
  const Th = new Float64Array(U * K).fill(hier ? atheta0 / (aTp / bTp) : atheta0 / btheta0);
  const B = new Float64Array(I * K).fill(hier ? abeta0 / (aBp / bBp) : abeta0 / bbeta0);
  const initMode = opts.init ?? 'perturbed';
  if (initMode === 'perturbed') {
    const rinit = new RNG(opts.seed ?? 1);
    for (let a = 0; a < U * K; a++) Th[a] *= 1 + 0.1 * rinit.uniform();
    for (let a = 0; a < I * K; a++) B[a] *= 1 + 0.1 * rinit.uniform();
  } else if (typeof initMode === 'object') { Th.set(initMode.Theta); B.set(initMode.B); }
  const Api = gate === 'beta' ? new Float64Array(UI).fill(api0) : null;
  const Bpi = gate === 'beta' ? new Float64Array(UI).fill(bpi0) : null;
  let muc = new Float64Array(U), mud = new Float64Array(I);
  let tauc = new Float64Array(U).fill(1 / sigmac2), taud = new Float64Array(I).fill(1 / sigmad2);
  let R = new Float64Array(U).fill(bTp), V = new Float64Array(I).fill(bBp);
  const D = new Float64Array(UI), Phi = gate === 'none' ? null : new Float64Array(UI);
  const nz = nonzeroCells(Y, U, I);
  const Wv = new Float64Array(nz.n);                    // W is only non-zero where Y > 0
  const prevTh = new Float64Array(U * K);
  const trace = []; let iterDone = 0, converged = false;
  const H = gate === 'pooled' ? new Float64Array(UI) : null;
  const ome = gate === 'pooled' ? new Float64Array(UI) : null;

  for (let it = 0; it < maxIter; it++) {
    matABt(Th, B, U, I, K, D);
    if (gate === 'pooled') {
      for (let u = 0; u < U; u++) for (let i = 0; i < I; i++) H[u * I + i] = muc[u] + mud[i];
    }
    if (Phi) {
      if (gate === 'beta') for (let a = 0; a < UI; a++) Phi[a] = expit(digamma(Api[a]) - digamma(Bpi[a]) - D[a]);
      else for (let a = 0; a < UI; a++) Phi[a] = expit(H[a] - D[a]);
      for (let n = 0; n < nz.n; n++) Phi[nz.u[n] * I + nz.i[n]] = 1.0;
    }
    for (let n = 0; n < nz.n; n++) {
      const a = nz.u[n] * I + nz.i[n], d = D[a];
      Wv[n] = d > 1e-10 ? (Phi ? Phi[a] : 1) * Y[a] / d : 0;
    }
    if (gate === 'beta') for (let a = 0; a < UI; a++) { Api[a] = api0 + Phi[a]; Bpi[a] = bpi0 + 1 - Phi[a]; }
    if (gate === 'pooled') {                              // Polya-Gamma variational updates for c and d
      for (let a = 0; a < UI; a++) {
        const u = (a / I) | 0, i = a - u * I;
        const xi = Math.sqrt(H[a] * H[a] + 1 / tauc[u] + 1 / taud[i]);
        ome[a] = Math.tanh(xi / 2) / (2 * xi);
      }
      const nc = new Float64Array(U), nd = new Float64Array(I);
      for (let u = 0; u < U; u++) { let so = 0; for (let i = 0; i < I; i++) so += ome[u * I + i]; tauc[u] = so + 1 / sigmac2; }
      for (let u = 0; u < U; u++) { let s = 0; for (let i = 0; i < I; i++) s += (Phi[u * I + i] - 0.5) - ome[u * I + i] * mud[i]; nc[u] = s / tauc[u]; }
      muc = nc;
      for (let i = 0; i < I; i++) { let so = 0; for (let u = 0; u < U; u++) so += ome[u * I + i]; taud[i] = so + 1 / sigmad2; }
      for (let i = 0; i < I; i++) { let s = 0; for (let u = 0; u < U; u++) s += (Phi[u * I + i] - 0.5) - ome[u * I + i] * muc[u]; nd[i] = s / taud[i]; }
      mud = nd;
    }
    // Theta update (uses old Theta, old B)
    let rateTh;                                           // U*K
    const thSum = rowSums(Th, U, K), bSum = colSums(B, I, K);
    if (hier) { for (let u = 0; u < U; u++) R[u] = (K * atheta0 + aTp) / (thSum[u] + aTp / bTp); }
    const WB = new Float64Array(U * K), PB = Phi ? new Float64Array(U * K) : null;
    for (let n = 0; n < nz.n; n++) { const u = nz.u[n], i = nz.i[n], w = Wv[n]; for (let k = 0; k < K; k++) WB[u * K + k] += w * B[i * K + k]; }
    if (Phi) for (let u = 0; u < U; u++) for (let i = 0; i < I; i++) { const f = Phi[u * I + i]; for (let k = 0; k < K; k++) PB[u * K + k] += f * B[i * K + k]; }
    const bSumOld = bSum, bRowOld = rowSums(B, I, K);
    for (let u = 0; u < U; u++) for (let k = 0; k < K; k++) {
      const num = atheta0 + Th[u * K + k] * WB[u * K + k];
      const base = hier ? R[u] : btheta0;
      const den = base + (Phi ? PB[u * K + k] : bSumOld[k]);
      Th[u * K + k] = num / den;
    }
    // B update (uses new Theta, old B)
    if (hier) { for (let i = 0; i < I; i++) V[i] = (K * abeta0 + aBp) / (bRowOld[i] + aBp / bBp); }
    const WtT = new Float64Array(I * K), PtT = Phi ? new Float64Array(I * K) : null;
    for (let n = 0; n < nz.n; n++) { const u = nz.u[n], i = nz.i[n], w = Wv[n]; for (let k = 0; k < K; k++) WtT[i * K + k] += w * Th[u * K + k]; }
    if (Phi) for (let u = 0; u < U; u++) for (let i = 0; i < I; i++) { const f = Phi[u * I + i]; for (let k = 0; k < K; k++) PtT[i * K + k] += f * Th[u * K + k]; }
    const thSumNew = colSums(Th, U, K);
    for (let i = 0; i < I; i++) for (let k = 0; k < K; k++) {
      const num = abeta0 + B[i * K + k] * WtT[i * K + k];
      const base = hier ? V[i] : bbeta0;
      const den = base + (Phi ? PtT[i * K + k] : thSumNew[k]);
      B[i * K + k] = num / den;
    }
    // surrogate objective (same quantity as simulation.py's trace)
    matABt(Th, B, U, I, K, D);
    let obj = 0;
    for (let a = 0; a < UI; a++) { const d = Math.max(D[a], 1e-10); obj += (Phi ? Phi[a] : 1) * (Y[a] * Math.log(d) - D[a]); }
    trace.push(obj);
    // stopping rule: relative max change in Theta
    let maxDiff = 0, maxPrev = 0;
    for (let a = 0; a < U * K; a++) { const df = Math.abs(Th[a] - prevTh[a]); if (df > maxDiff) maxDiff = df; if (prevTh[a] > maxPrev) maxPrev = prevTh[a]; }
    const change = maxDiff / (maxPrev + 1);
    iterDone = it + 1;
    yield { iter: iterDone, maxIter, trace: obj, change };
    if (it > 5 && change < tol) { converged = true; break; }
    prevTh.set(Th);
  }
  let pi = null;
  if (gate === 'beta') { pi = new Float64Array(UI); for (let a = 0; a < UI; a++) pi[a] = Api[a] / (Api[a] + Bpi[a]); }
  if (gate === 'pooled') { pi = new Float64Array(UI); for (let u = 0; u < U; u++) for (let i = 0; i < I; i++) pi[u * I + i] = expit(muc[u] + mud[i]); }
  return { Theta: Th, B, pi, muc: gate === 'pooled' ? muc : null, mud: gate === 'pooled' ? mud : null, trace, nIter: iterDone, converged, U, I, K, model, algo: 'CAVI' };
}

// ---------------------------------------------------------------- Gibbs
export function* gibbsGen(model, Y, U, I, K, seed, opts = {}) {
  const p = P(opts.params), burn = opts.burn ?? 300, keep = opts.keep ?? 400;
  const rng = new RNG(seed);
  const hier = isHier(model), gate = gateOf(model);
  const { atheta0, btheta0, abeta0, bbeta0, api0, bpi0, atheta_prime: aTp, abeta_prime: aBp,
    btheta_prime: bTp, bbeta_prime: bBp, sigmac2, sigmad2 } = p;
  const UI = U * I;
  // initial draws, as in simulation.py
  const Th = new Float64Array(U * K), B = new Float64Array(I * K);
  for (let a = 0; a < U * K; a++) Th[a] = rng.gamma(atheta0, hier ? atheta0 / bTp : btheta0);
  for (let a = 0; a < I * K; a++) B[a] = rng.gamma(abeta0, hier ? abeta0 / bBp : bbeta0);
  let Pi = null;
  if (gate === 'beta') { Pi = new Float64Array(UI); for (let a = 0; a < UI; a++) Pi[a] = rng.beta(api0, bpi0); }
  let c = new Float64Array(U), d = new Float64Array(I);
  if (gate === 'pooled') { for (let u = 0; u < U; u++) c[u] = rng.normal(0, Math.sqrt(sigmac2)); for (let i = 0; i < I; i++) d[i] = rng.normal(0, Math.sqrt(sigmad2)); }
  const Z = new Uint8Array(UI).fill(1), Dm = new Float64Array(UI);
  const R = new Float64Array(U), V = new Float64Array(I);
  const nz = nonzeroCells(Y, U, I);
  const sub = new Float64Array(K), w = new Float64Array(K);
  const trace = [];
  const ThSum = new Float64Array(U * K), BSum = new Float64Array(I * K);
  const piSum = gate === 'none' ? null : new Float64Array(UI);
  let nKept = 0;

  for (let t = 0; t < burn + keep; t++) {
    matABt(Th, B, U, I, K, Dm);
    if (gate !== 'none') {
      for (let u = 0; u < U; u++) for (let i = 0; i < I; i++) {
        const a = u * I + i;
        const pe = gate === 'beta' ? Pi[a] : expit(c[u] + d[i]);
        const p1 = pe * Math.exp(-Math.min(Math.max(Dm[a], 0), 500)), p0 = 1 - pe;
        Z[a] = rng.uniform() < Math.min(1, Math.max(0, p1 / (p0 + p1 + 1e-15))) ? 1 : 0;
      }
      for (let n = 0; n < nz.n; n++) Z[nz.u[n] * I + nz.i[n]] = 1;
      if (gate === 'beta') for (let a = 0; a < UI; a++) Pi[a] = rng.beta(api0 + Z[a], bpi0 + 1 - Z[a]);
      if (gate === 'pooled') {
        const Om = new Float64Array(UI);
        for (let u = 0; u < U; u++) for (let i = 0; i < I; i++) Om[u * I + i] = rng.polyaGamma1(c[u] + d[i]);
        for (let u = 0; u < U; u++) {
          let so = 0, sk = 0;
          for (let i = 0; i < I; i++) { const a = u * I + i; so += Om[a]; sk += (Z[a] - 0.5) - Om[a] * d[i]; }
          const tau = so + 1 / sigmac2; c[u] = rng.normal(sk / tau, 1 / Math.sqrt(tau));
        }
        for (let i = 0; i < I; i++) {
          let so = 0, sk = 0;
          for (let u = 0; u < U; u++) { const a = u * I + i; so += Om[a]; sk += (Z[a] - 0.5) - Om[a] * c[u]; }
          const tau = so + 1 / sigmad2; d[i] = rng.normal(sk / tau, 1 / Math.sqrt(tau));
        }
      }
    }
    // latent sub-counts, accumulated straight into per-user and per-item totals
    const Ysub_u = new Float64Array(U * K), Ysub_i = new Float64Array(I * K);   // (U x K) sums over items, (I x K) sums over users
    for (let n = 0; n < nz.n; n++) {
      const u = nz.u[n], i = nz.i[n];
      for (let k = 0; k < K; k++) w[k] = Th[u * K + k] * B[i * K + k];
      rng.multinomial(Y[u * I + i], w, 0, K, sub);
      for (let k = 0; k < K; k++) { Ysub_u[u * K + k] += sub[k]; Ysub_i[i * K + k] += sub[k]; }
    }
    const bSum = colSums(B, I, K), thSumOld = rowSums(Th, U, K), bRowOld = rowSums(B, I, K);
    let ZB = null, ZtT = null;
    if (gate !== 'none') {
      ZB = new Float64Array(U * K);
      for (let u = 0; u < U; u++) for (let i = 0; i < I; i++) if (Z[u * I + i]) for (let k = 0; k < K; k++) ZB[u * K + k] += B[i * K + k];
    }
    if (hier) for (let u = 0; u < U; u++) R[u] = rng.gamma(K * atheta0 + aTp, thSumOld[u] + aTp / bTp);
    for (let u = 0; u < U; u++) for (let k = 0; k < K; k++) {
      const base = hier ? R[u] : btheta0;
      Th[u * K + k] = rng.gamma(atheta0 + Ysub_u[u * K + k], base + (ZB ? ZB[u * K + k] : bSum[k]));
    }
    if (hier) for (let i = 0; i < I; i++) V[i] = rng.gamma(K * abeta0 + aBp, bRowOld[i] + aBp / bBp);
    const thSum = colSums(Th, U, K);
    if (gate !== 'none') {
      ZtT = new Float64Array(I * K);
      for (let u = 0; u < U; u++) for (let i = 0; i < I; i++) if (Z[u * I + i]) for (let k = 0; k < K; k++) ZtT[i * K + k] += Th[u * K + k];
    }
    for (let i = 0; i < I; i++) for (let k = 0; k < K; k++) {
      const base = hier ? V[i] : bbeta0;
      B[i * K + k] = rng.gamma(abeta0 + Ysub_i[i * K + k], base + (ZtT ? ZtT[i * K + k] : thSum[k]));
    }
    matABt(Th, B, U, I, K, Dm);
    let obj = 0;
    for (let a = 0; a < UI; a++) obj += (gate === 'none' ? 1 : Z[a]) * (Y[a] * Math.log(Math.max(Dm[a], 1e-10)) - Dm[a]);
    trace.push(obj);
    if (t >= burn) {
      for (let a = 0; a < U * K; a++) ThSum[a] += Th[a];
      for (let a = 0; a < I * K; a++) BSum[a] += B[a];
      if (gate === 'beta') for (let a = 0; a < UI; a++) piSum[a] += Pi[a];
      if (gate === 'pooled') for (let u = 0; u < U; u++) for (let i = 0; i < I; i++) piSum[u * I + i] += expit(c[u] + d[i]);
      nKept++;
    }
    yield { iter: t + 1, maxIter: burn + keep, phase: t < burn ? 'burn-in' : 'sampling', trace: obj };
  }
  const ThE = ThSum.map((x) => x / nKept), BE = BSum.map((x) => x / nKept);
  const pi = piSum ? piSum.map((x) => x / nKept) : null;
  return { Theta: ThE, B: BE, pi, trace, burn, keep, U, I, K, model, algo: 'Gibbs', nIter: burn + keep };
}

export function runSync(gen, onYield) {
  let r;
  while (!(r = gen.next()).done) if (onYield) onYield(r.value);
  return r.value;
}
export const lambdaOf = (fit) => { const L = new Float64Array(fit.U * fit.I); matABt(fit.Theta, fit.B, fit.U, fit.I, fit.K, L); return L; };
