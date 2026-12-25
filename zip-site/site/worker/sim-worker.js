// Module worker:  const w = new Worker('worker/sim-worker.js', { type: 'module' });
//   w.postMessage({ cmd: 'check', config })           -> {type:'check', ok, errors, estMs}
//   w.postMessage({ cmd: 'run', ...jobMessage })      -> {type:'progress'|'jobdone'|'done'|'error'|'cancelled'}
//   w.postMessage({ cmd: 'cancel' })
import { runJob } from '../engine/job.js';
import { checkJob } from '../engine/limits.js';
let cancelled = false;
self.onmessage = async (e) => {
  const m = e.data;
  if (m.cmd === 'cancel') { cancelled = true; return; }
  if (m.cmd === 'check') { self.postMessage({ type: 'check', ...checkJob(m.config) }); return; }
  if (m.cmd === 'run') {
    cancelled = false;
    await runJob(m, { post: (x) => self.postMessage(x), isCancelled: () => cancelled, yieldFn: () => new Promise((r) => setTimeout(r, 0)) });
  }
};
