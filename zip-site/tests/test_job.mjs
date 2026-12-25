import { runJob } from '../site/engine/job.js';
import { checkJob, BUDGET_MS } from '../site/engine/limits.js';
let fails = 0;
const report = (n, ok, d) => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${d}`); };
const yieldFn = () => new Promise((r) => setImmediate(r));

// limits
report('limit: oversize rejected', !checkJob({ algo: 'Gibbs', model: 'ZIPHPF_Pooled', U: 60, I: 200, K: 20, burn: 200, keep: 200 }).ok, '');
report('limit: default Gibbs accepted', checkJob({ algo: 'Gibbs', model: 'ZIPHPF_Pooled', U: 40, I: 150, K: 12, burn: 100, keep: 100 }).ok, '');
report('limit: non-integer rejected', !checkJob({ algo: 'CAVI', model: 'PF', U: 40.5, I: 150, K: 10 }).ok, '');

// full run: two jobs, progress then done, with metrics and point clouds
{
  const msgs = []; const t0 = performance.now();
  const out = await runJob({ jobs: [{ model: 'ZIPHPF_Pooled', algo: 'CAVI' }, { model: 'ZIPHPF', algo: 'Gibbs' }], dataModel: 'ZIPHPF_Pooled', U: 30, I: 100, K: 8, seed: 42,
    cavi: { maxIter: 200 }, gibbs: { burn: 40, keep: 40 } }, { post: (m) => msgs.push(m), isCancelled: () => false, yieldFn });
  const types = msgs.map((m) => m.type);
  report('run: completes with 2 results', out.results?.length === 2 && types.at(-1) === 'done', `${(performance.now() - t0).toFixed(0)} ms, messages: ${[...new Set(types)].join(',')}`);
  const [a, b] = out.results;
  report('run: pooled CAVI has pi metrics + points', a.metrics.piMSE >= 0 && a.piPoints.length > 100 && a.lambdaPoints.length > 100, `piMSE ${a.metrics.piMSE.toFixed(4)} R2 ${a.metrics.piR2.toFixed(3)} logLambdaR2 ${a.metrics.logLambdaR2.toFixed(3)}`);
  report('run: ZIP-HPF collapses (pi MSE much worse than pooled)', b.metrics.piMSE > 2 * a.metrics.piMSE, `ZIP-HPF Gibbs piMSE ${b.metrics.piMSE.toFixed(4)} vs pooled CAVI ${a.metrics.piMSE.toFixed(4)}`);
}
// cancel mid-run
{
  const msgs = []; let cancel = false;
  const out = await runJob({ jobs: [{ model: 'PF', algo: 'Gibbs' }], U: 40, I: 150, K: 14, seed: 1, gibbs: { burn: 150, keep: 150 } },
    { post: (m) => { msgs.push(m); if (m.type === 'progress' && m.iter > 10) cancel = true; }, isCancelled: () => cancel, yieldFn });
  report('cancel: stops early and reports it', out.cancelled === true && msgs.at(-1).type === 'cancelled', `last message ${msgs.at(-1).type}`);
}
// rejected job posts an error, not a crash
{
  const msgs = [];
  const out = await runJob({ jobs: [{ model: 'PF', algo: 'Gibbs' }], U: 500, I: 150, K: 14 }, { post: (m) => msgs.push(m), isCancelled: () => false, yieldFn });
  report('over-limit job rejected cleanly', out.error && msgs[0].type === 'error', msgs[0].errors[0]);
}
console.log(fails ? `\n${fails} FAILED` : '\nall job tests passed');
process.exit(fails ? 1 : 0);
