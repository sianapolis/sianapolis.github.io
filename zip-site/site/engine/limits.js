// Hard caps for the live sandbox. Costs are Node/V8 measurements (tests/bench_caps.mjs) rounded UP.
// Real phones are typically 2-4x slower than the numbers used here; tune BUDGET_MS after testing on a device.
export const BUDGET_MS = 1500;                          // estimated time (on the benchmark machine) allowed per fit
export const LIMITS = {
  U: { min: 10, max: 60 }, I: { min: 30, max: 200 }, K: { min: 2, max: 20 },
  caviIters: { min: 10, max: 300 }, gibbsBurn: { min: 10, max: 200 }, gibbsKeep: { min: 10, max: 200 },
};
const NS_PER_UNIT = { CAVI: 12, Gibbs: { PF: 50, HPF: 60, ZIPMF: 45, ZIPHPF: 55, ZIPHPF_Pooled: 65 } };

export function estimateMs(algo, model, U, I, K, iters) {
  const ns = algo === 'CAVI' ? NS_PER_UNIT.CAVI : NS_PER_UNIT.Gibbs[model];
  return (U * I * K * ns * iters) / 1e6;
}
// Returns { ok, errors[], estMs }. Never throws: the UI shows the messages next to the sliders.
export function checkJob({ algo, model, U, I, K, caviIters = 300, burn = 150, keep = 150 }) {
  const errors = [], L = LIMITS;
  const rng = (name, v, r) => { if (!Number.isInteger(v) || v < r.min || v > r.max) errors.push(`${name} must be an integer between ${r.min} and ${r.max}`); };
  rng('Users', U, L.U); rng('Items', I, L.I); rng('Factors K', K, L.K);
  let iters;
  if (algo === 'CAVI') { rng('CAVI iterations', caviIters, L.caviIters); iters = caviIters; }
  else if (algo === 'Gibbs') { rng('Burn-in', burn, L.gibbsBurn); rng('Kept samples', keep, L.gibbsKeep); iters = burn + keep; }
  else errors.push('algorithm must be CAVI or Gibbs');
  const estMs = errors.length ? NaN : estimateMs(algo, model, U, I, K, iters);
  if (!errors.length && estMs > BUDGET_MS) errors.push(`estimated ${(estMs / 1000).toFixed(1)} s exceeds the ${(BUDGET_MS / 1000).toFixed(1)} s budget; reduce users, items, factors or iterations`);
  return { ok: errors.length === 0, errors, estMs };
}
