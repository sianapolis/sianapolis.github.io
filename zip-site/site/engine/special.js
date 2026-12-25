// Special functions used by the samplers and CAVI updates.
export const expit = (x) => (x >= 0 ? 1 / (1 + Math.exp(-x)) : Math.exp(x) / (1 + Math.exp(x)));

// Digamma: recurrence to x>=6, then asymptotic series (abs error ~1e-12).
export function digamma(x) {
  let r = 0;
  while (x < 6) { r -= 1 / x; x += 1; }
  const f = 1 / (x * x);
  return r + Math.log(x) - 0.5 / x - f * (1 / 12 - f * (1 / 120 - f * (1 / 252 - f * (1 / 240 - f / 132))));
}

// erfc: Numerical Recipes Chebyshev fit, fractional error < 1.2e-7 everywhere.
export function erfc(x) {
  const z = Math.abs(x), t = 1 / (1 + 0.5 * z);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 +
    t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? r : 2 - r;
}

// log of the standard normal CDF, stable in the lower tail.
export function logPhi(x) {
  if (x > -5) return Math.log(0.5 * erfc(-x / Math.SQRT2));
  const x2 = x * x;
  return -0.5 * x2 - Math.log(-x) - 0.9189385332046727 + Math.log(1 - 1 / x2 + 3 / (x2 * x2));
}
