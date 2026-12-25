// Runs simulation jobs in time slices so a Web Worker can still receive 'cancel' messages.
import { generate, caviGen, gibbsGen, lambdaOf, MODELS } from './models.js';
import { mse, logLambdaMetrics } from './metrics.js';
import { RNG } from './rng.js';
import { checkJob } from './limits.js';

const SLICE_MS = 25;
const subsample = (n, max, seed) => { if (n <= max) return Array.from({ length: n }, (_, i) => i); const r = new RNG(seed), s = new Set(); while (s.size < max) s.add(Math.floor(r.uniform() * n)); return [...s]; };
const r2 = (t, e) => { const n = t.length; let m = 0; for (const x of t) m += x; m /= n; let res = 0, tot = 0; for (let i = 0; i < n; i++) { res += (e[i] - t[i]) ** 2; tot += (t[i] - m) ** 2; } return 1 - res / (tot + 1e-15); };

/**
 * msg = { jobs:[{model, algo}], dataModel:'own'|MODEL, U, I, K, seed, params, cavi:{maxIter,tol,init}, gibbs:{burn,keep} }
 * env = { post(obj), isCancelled(), yieldFn() }
 */
export async function runJob(msg, env) {
  const { post, isCancelled, yieldFn } = env;
  const { U, I, K } = msg, seed = msg.seed ?? 42, results = [];
  for (const [idx, job] of msg.jobs.entries()) {
    const cfg = { algo: job.algo, model: job.model, U, I, K, caviIters: msg.cavi?.maxIter ?? 300, burn: msg.gibbs?.burn ?? 150, keep: msg.gibbs?.keep ?? 150 };
    const chk = checkJob(cfg);
    if (!chk.ok) { post({ type: 'error', job: idx, errors: chk.errors }); return { error: chk.errors }; }
    if (!MODELS.includes(job.model)) { post({ type: 'error', job: idx, errors: ['unknown model ' + job.model] }); return { error: ['unknown model'] }; }
    const dataModel = !msg.dataModel || msg.dataModel === 'own' ? job.model : msg.dataModel;
    const data = generate(dataModel, U, I, K, seed, msg.params);
    const t0 = performance.now();
    const gen = job.algo === 'CAVI'
      ? caviGen(job.model, data.Y, U, I, K, { params: msg.params, maxIter: cfg.caviIters, tol: msg.cavi?.tol ?? 1e-4, init: msg.cavi?.init ?? 'perturbed', seed })
      : gibbsGen(job.model, data.Y, U, I, K, seed + 10, { params: msg.params, burn: cfg.burn, keep: cfg.keep });
    let r, sliceStart = performance.now(), cancelled = false;
    while (!(r = gen.next()).done) {
      if (performance.now() - sliceStart > SLICE_MS) {
        post({ type: 'progress', job: idx, jobs: msg.jobs.length, ...r.value });
        await yieldFn();
        if (isCancelled()) { gen.return(); cancelled = true; break; }
        sliceStart = performance.now();
      }
    }
    if (cancelled) { post({ type: 'cancelled', job: idx }); return { cancelled: true }; }
    const fit = r.value, lam = lambdaOf(fit), ms = performance.now() - t0;
    const lm = logLambdaMetrics(data.lambda, lam);
    const out = { model: job.model, algo: job.algo, dataModel, ms, nIter: fit.nIter, converged: fit.converged ?? null, trace: fit.trace,
      metrics: { lambdaMSE: mse(data.lambda, lam), logLambdaR2: lm.r2, logLambdaPearson: lm.pearson } };
    const idxs = subsample(lam.length, 3000, seed + 7);
    out.lambdaPoints = idxs.filter((i) => data.lambda[i] > 0 && lam[i] > 0).map((i) => [Math.log(data.lambda[i]), Math.log(lam[i])]);
    if (fit.pi && data.pi) {
      out.metrics.piMSE = mse(data.pi, fit.pi);
      out.metrics.piR2 = r2(Array.from(data.pi), Array.from(fit.pi));
      out.piPoints = idxs.map((i) => [data.pi[i], fit.pi[i]]);
    } else if (fit.pi) out.piNote = 'data-generating process has no exposure gate; estimated exposure shown without a truth';
    results.push(out);
    post({ type: 'jobdone', job: idx, result: out });
  }
  post({ type: 'done', results });
  return { results };
}
