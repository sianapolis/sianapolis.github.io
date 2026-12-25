// Same definitions as simulation.py: MSE, and log-lambda R^2 measured against the 45-degree line (not a regression R^2).
export function mse(a, b) { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return s / a.length; }
export function logLambdaMetrics(trueLam, estLam) {
  const lt = [], le = [];
  for (let i = 0; i < trueLam.length; i++) if (trueLam[i] > 0 && estLam[i] > 0) { lt.push(Math.log(trueLam[i])); le.push(Math.log(estLam[i])); }
  const n = lt.length; if (n < 3) return { r2: NaN, pearson: NaN };
  const mt = lt.reduce((a, b) => a + b, 0) / n, me = le.reduce((a, b) => a + b, 0) / n;
  let res = 0, tot = 0, sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { res += (le[i] - lt[i]) ** 2; tot += (lt[i] - mt) ** 2; sxy += (lt[i] - mt) * (le[i] - me); sxx += (lt[i] - mt) ** 2; syy += (le[i] - me) ** 2; }
  return { r2: 1 - res / (tot + 1e-15), pearson: sxy / Math.sqrt(sxx * syy) };
}
