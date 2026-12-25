// Seedable RNG (xoshiro128**) plus the exact samplers the models need.
import { logPhi } from './special.js';

const rotl = (x, k) => (x << k) | (x >>> (32 - k));
const TRUNC = 0.64, TRUNC_RECIP = 1 / 0.64, PISQ = Math.PI * Math.PI;

export class RNG {
  constructor(seed = 1) {
    let s = seed >>> 0;
    const sm = () => {                                  // splitmix32 to spread the seed
      s = (s + 0x9e3779b9) >>> 0;
      let z = s;
      z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
      z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
      return (z ^ (z >>> 16)) >>> 0;
    };
    this.a = sm(); this.b = sm(); this.c = sm(); this.d = sm();
    this.spare = null;
  }
  u32() {
    const r = Math.imul(rotl(Math.imul(this.b, 5), 7), 9);
    const t = this.b << 9;
    this.c ^= this.a; this.d ^= this.b; this.b ^= this.c; this.a ^= this.d; this.c ^= t; this.d = rotl(this.d, 11);
    return r >>> 0;
  }
  uniform() {                                           // in (0,1), 53 bits
    const hi = this.u32() >>> 5, lo = this.u32() >>> 6;
    return (hi * 67108864 + lo + 0.5) / 9007199254740992;
  }
  normal(mean = 0, sd = 1) {                            // Marsaglia polar
    if (this.spare !== null) { const s = this.spare; this.spare = null; return mean + sd * s; }
    let u, v, q;
    do { u = 2 * this.uniform() - 1; v = 2 * this.uniform() - 1; q = u * u + v * v; } while (q >= 1 || q === 0);
    const f = Math.sqrt(-2 * Math.log(q) / q);
    this.spare = v * f;
    return mean + sd * u * f;
  }
  exponential() { return -Math.log(this.uniform()); }
  gammaStd(a) {                                         // Marsaglia-Tsang, Gamma(a, 1)
    if (a < 1) return this.gammaStd(a + 1) * Math.pow(this.uniform(), 1 / a);
    const d = a - 1 / 3, c = 1 / Math.sqrt(9 * d);
    for (;;) {
      let x, v;
      do { x = this.normal(); v = 1 + c * x; } while (v <= 0);
      v = v * v * v;
      const u = this.uniform();
      if (u < 1 - 0.0331 * x * x * x * x) return d * v;
      if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
    }
  }
  gamma(shape, rate) { return this.gammaStd(shape) / rate; }   // mean = shape / rate
  beta(a, b) { const x = this.gammaStd(a), y = this.gammaStd(b); return x / (x + y); }
  bernoulli(p) { return this.uniform() < p ? 1 : 0; }
  binomial(n, p) {                                      // exact; Knuth's beta recursion for large n
    if (n <= 0 || p <= 0) return 0;
    if (p >= 1) return n;
    if (n <= 30) { let c = 0; for (let i = 0; i < n; i++) if (this.uniform() < p) c++; return c; }
    const a = 1 + (n >> 1), b = n + 1 - a, x = this.beta(a, b);
    return x >= p ? this.binomial(a - 1, p / x) : a + this.binomial(b - 1, (p - x) / (1 - x));
  }
  poisson(lam) {                                        // exact; Gamma/Binomial recursion for lam >= 10
    if (lam <= 0) return 0;
    if (lam < 10) { const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= this.uniform(); } while (p > L); return k - 1; }
    const m = Math.floor(0.875 * lam), x = this.gammaStd(m);
    return x < lam ? m + this.poisson(lam - x) : this.binomial(m - 1, lam / x);
  }
  // Multinomial(n, w / sum(w)) written into out[0..K). Weights need not be normalised.
  multinomial(n, w, off, K, out) {
    let rest = 0;
    for (let k = 0; k < K; k++) rest += w[off + k];
    let rem = n;
    for (let k = 0; k < K - 1; k++) {
      if (rem === 0) { out[k] = 0; continue; }
      const p = rest > 0 ? Math.min(1, w[off + k] / rest) : 1 / (K - k);
      const x = this.binomial(rem, p);
      out[k] = x; rem -= x; rest -= w[off + k];
    }
    out[K - 1] = rem;
  }
  // ---- Polya-Gamma PG(1, z), exact (Devroye / Polson-Scott-Windle 2013, as in BayesLogit)
  _rtigauss(Z) {
    Z = Math.abs(Z);
    const t = TRUNC;
    let X = t + 1;
    if (TRUNC_RECIP > Z) {
      let alpha = 0;
      while (this.uniform() > alpha) {
        let E1 = this.exponential(), E2 = this.exponential();
        while (E1 * E1 > 2 * E2 / t) { E1 = this.exponential(); E2 = this.exponential(); }
        X = 1 + E1 * t;
        X = t / (X * X);
        alpha = Math.exp(-0.5 * Z * Z * X);
      }
    } else {
      const mu = 1 / Z;
      while (X > t) {
        let Y = this.normal(); Y *= Y;
        const halfMu = 0.5 * mu, muY = mu * Y;
        X = mu + halfMu * muY - halfMu * Math.sqrt(4 * muY + muY * muY);
        if (this.uniform() > mu / (mu + X)) X = mu * mu / X;
      }
    }
    return X;
  }
  polyaGamma1(z) {
    const Z = Math.abs(z) * 0.5;
    const fz = PISQ / 8 + Z * Z / 2;
    const t = TRUNC;
    const b = Math.sqrt(1 / t) * (t * Z - 1), a = -Math.sqrt(1 / t) * (t * Z + 1);
    const x0 = Math.log(fz) + fz * t;
    const qdivp = (4 / Math.PI) * (Math.exp(x0 - Z + logPhi(b)) + Math.exp(x0 + Z + logPhi(a)));
    const pTexp = 1 / (1 + qdivp);
    const coef = (n, x) => {
      const K = (n + 0.5) * Math.PI;
      if (x > t) return K * Math.exp(-0.5 * K * K * x);
      if (x > 0) return Math.exp(-1.5 * (Math.log(0.5 * Math.PI) + Math.log(x)) + Math.log(K) - 2 * (n + 0.5) * (n + 0.5) / x);
      return 0;
    };
    for (;;) {
      const X = this.uniform() < pTexp ? t + this.exponential() / fz : this._rtigauss(Z);
      let S = coef(0, X);
      const Y = this.uniform() * S;
      let n = 0, accepted = false;
      for (;;) {
        n++;
        if (n & 1) { S -= coef(n, X); if (Y <= S) { accepted = true; break; } }
        else { S += coef(n, X); if (Y > S) break; }
        if (n > 1000) { accepted = true; break; }
      }
      if (accepted) return 0.25 * X;
    }
  }
}
