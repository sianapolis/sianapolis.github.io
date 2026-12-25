// Full validation. Needs node >= 18, python3 with numpy/scipy/polyagamma/tqdm, and your simulation.py:
//   SIM_PY=/path/to/simulation.py node tests/run_all.mjs
import { spawnSync } from 'child_process';
const SIM = process.env.SIM_PY || '../zero-inflation-poisson-matrix-factorisation/simulation.py';
const steps = [
  ['samplers (moments, Polya-Gamma vs theory and vs python package)', 'node', ['tests/test_samplers.mjs']],
  ['export identical datasets', 'node', ['tests/export_data.mjs']],
  ['python reference (original simulation.py functions)', 'python3', ['tests/py_reference.py', SIM, '6']],
  ['CAVI + Gibbs parity vs python', 'node', ['tests/test_parity.mjs']],
  ['data generators vs python', 'node', ['tests/test_generators.mjs', SIM]],
  ['job runner, limits, cancel', 'node', ['tests/test_job.mjs']],
  ['wording file: formulas typeset, no Unicode symbols, no missing text', 'node', ['tests/check_copy.mjs']],
  ['site pages in a headless DOM (needs: npm install)', 'node', ['tests/test_site.mjs']],
];
let bad = 0;
for (const [name, cmd, args] of steps) {
  console.log(`\n=== ${name}`);
  const r = spawnSync(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });
  const lines = (r.stdout || '').trim().split('\n');
  console.log(lines.filter((l) => /^(PASS|FAIL)|passed|FAILED|done/.test(l) || r.status).slice(0, 60).join('\n'));
  if (r.status !== 0) { bad++; console.log(`>>> step failed (exit ${r.status})`); }
}
console.log(bad ? `\n${bad} step(s) failed` : '\nALL STEPS PASSED');
process.exit(bad ? 1 : 0);
