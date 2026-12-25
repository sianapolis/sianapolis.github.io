import { $, $$, M, esc, plot, layout, MODEL, MODEL_KEYS, COLOR, num, pm, setTex, pframe, renderMath, tickName } from '../ui.js';
import { checkJob, LIMITS, BUDGET_MS } from '../../engine/limits.js';
import { C, CT } from '../copy.js';

let worker = null;

// ------------------------------------------------------------------ settings table (dissertation, Section 4.1.1)
const PARAMS = [
  ['Size of each dataset', 'U=100,\\ I=500,\\ K=50', 'Listeners, tracks and hidden factors'],
  ['Random seed', '42', 'The starting point of the random number generator'],
  ['Starting belief for tastes and track characteristics', 'a=0.3,\\ b=1.0', 'A Gamma distribution: shape and rate'],
  ['Starting belief for exposure (ZIP-MF, ZIP-HPF)', '\\mathrm{Beta}(2,\\,3)', 'An average exposure probability of 0.4'],
  ['Overall levels (hierarchical models)', "a'=3.0,\\ b'=1.0", 'Gamma starting beliefs for listener activity and track popularity'],
  ['Spread of the pooled exposure effects', '\\sigma_c^2=\\sigma_d^2=1.0', 'Variance of the listener and track exposure effects'],
  ['CAVI', '500\\text{ steps at most},\\ 10^{-4}', 'Stops when the largest relative change in the tastes falls below the tolerance'],
  ['Gibbs sampling', '300\\text{ warm-up},\\ 400\\text{ kept}', 'See the note below the table'],
  ['Replication study', '50\\text{ datasets},\\ 350+150\\text{ draws}', 'Shorter runs for each of the 50 datasets'],
];
// Figure 4 labels in the submitted dissertation (mean rate error over 50 replicates), kept only for the comparison panel
const DISS_FIG4 = { 'PF|CAVI': 4.39, 'PF|Gibbs': 1.69, 'ZIPMF|CAVI': 4.64, 'ZIPMF|Gibbs': 4.08, 'HPF|CAVI': 86.82, 'HPF|Gibbs': 7.10,
  'ZIPHPF|CAVI': 95.10, 'ZIPHPF|Gibbs': 93.40, 'ZIPHPF_Pooled|CAVI': 79.75, 'ZIPHPF_Pooled|Gibbs': 54.33 };
const DISS_TABLE2 = { cavi: [0.0651, 0.0067], gibbs: [0.0650, 0.0054] };      // Table 2: separate, pooled
const ALGO_COL = { CAVI: '#8fb0ff', Gibbs: '#ffc15e' };
// measured on the 500-listener, 78,532-track matrix, MacBook Air, 24 GB (bench_gibbs.py; 5 steps including set-up)
const GIBBS = { K50: { PF: 1.0, HPF: 0.9, ZIPMF: 5.4, ZIPHPF: 5.4, ZIPHPF_Pooled: 9.6 }, K100: { PF: 1.7, HPF: 1.6, ZIPMF: 6.2, ZIPHPF: 6.0, ZIPHPF_Pooled: 9.4 } };
const MEM = { K50: { PF: 2.1, HPF: 2.2, ZIPMF: 5.0, ZIPHPF: 5.0, ZIPHPF_Pooled: 5.9 }, K100: { PF: 2.6, HPF: 2.7, ZIPMF: 5.3, ZIPHPF: 5.6, ZIPHPF_Pooled: 6.5 } };
const CAVI100 = [['PF', 72, '1:00', 0.83, true], ['HPF', 82, '1:09', 0.84, true], ['ZIPMF', 136, '7:52', 3.47, true], ['ZIPHPF', 200, '11:33', 3.47, true], ['ZIPHPF_Pooled', 500, '19:30', 2.34, false]];

const swatch = (k) => `<span class="swatch" style="background:${MODEL[k].color}"></span>${MODEL[k].label}`;
async function loadJSON(rel) { try { const r = await fetch(new URL(rel, import.meta.url)); return r.ok ? await r.json() : null; } catch { return null; } }
function table(head, rows, numericFrom = 1) {
  return `<div class="tablewrap"><table><thead><tr>${head.map((h, i) => `<th class="${i >= numericFrom ? 'n' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td class="${i >= numericFrom ? 'n' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const SYM = { lam: M('\\lambda'), pi: M('\\pi'), r2lam: M('R^2\\text{ of }\\log\\lambda') };
const ratio = (a, b) => M(`${(a / b).toFixed(1)}\\times`);

// ------------------------------------------------------------------ results from simulation.py's CSV files
async function canonical(root) {
  const [canon, iso, arrays] = await Promise.all([loadJSON('../../data/sim/canonical.json'), loadJSON('../../data/sim/isolation_replicated.json'), loadJSON('../../data/sim/base_run_arrays.json')]);
  if (!canon) { root.innerHTML = '<p class="note warn">The result files were not found (data/sim/canonical.json). Run scripts/csv_to_site_json.py and copy the output into the site.</p>'; return; }
  const raw = canon.replication_raw, sum = canon.replication_summary, nrep = canon.n_replicates;
  const order = (m) => MODEL_KEYS.indexOf(m);
  const sumRows = [...sum].sort((x, y) => order(x.model) - order(y.model) || (x.algo < y.algo ? -1 : 1));
  const d = (x) => (x !== null && x < 0.1 ? 4 : 3);
  const iso1 = Object.fromEntries(canon.isolation.map((r) => [(r.parametrisation.startsWith('Independent') ? 'ind|' : 'poo|') + r.algo, r.pi_mse]));
  const isoRows = [
    ['Re-run of the released script, CAVI, one dataset', iso1['ind|CAVI'], iso1['poo|CAVI']],
    ['Re-run of the released script, Gibbs, one dataset', iso1['ind|Gibbs'], iso1['poo|Gibbs']],
    ...(iso ? [[`${iso.n} fresh datasets, CAVI, average (the ratio ranged from ${iso.ratio_min.toFixed(0)} to ${iso.ratio_max.toFixed(0)} times)`, iso.independent_mean, iso.pooled_mean]] : []),
    ['Dissertation Table 2, CAVI', ...DISS_TABLE2.cavi], ['Dissertation Table 2, Gibbs', ...DISS_TABLE2.gibbs],
  ];
  const misGroups = {}; canon.misspecification.forEach((r) => { const k = r.check + '|' + r.algo; (misGroups[k] = misGroups[k] || { check: r.check, algo: r.algo })[r.cell_group.startsWith('Y=0') ? 'z' : 'p'] = r.mean_pi_hat; });
  const diffRows = Object.entries(DISS_FIG4).map(([k, v]) => { const [m, a] = k.split('|'), r = sum.find((x) => x.model === m && x.algo === a); return [swatch(m), a, num(v, 2), num(r.lambda_mse_mean, 2), num((r.lambda_mse_mean / v - 1) * 100, 1) + M('\\%')]; });
  root.innerHTML = `
    <h3>${CT('sim.box.title')}</h3><div class="prose">${C('sim.box.intro')}</div>
    <div class="grid2"><div class="card">${pframe('bx-lam', `Error in the average play rate ${M('\\lambda')}, on a logarithmic scale`, 'tall')}</div><div class="card">${pframe('bx-pi', `Error in the exposure probability ${M('\\pi')}`, 'tall')}</div></div>
    <div class="card" style="margin-top:16px">${pframe('bx-r2', `R-squared between the estimated and true ${M('\\log\\lambda')} (higher is better)`)}</div>

    <h3 style="margin-top:30px">${CT('sim.avg.title')}</h3><div class="prose">${C('sim.avg.intro')}</div>
    ${table(['Model', 'Method', `Error in ${SYM.lam}`, `Error in ${SYM.pi}`, SYM.r2lam], sumRows.map((r) => [swatch(r.model), r.algo, pm(r.lambda_mse_mean, r.lambda_mse_sd, d(r.lambda_mse_mean)), pm(r.pi_mse_mean, r.pi_mse_sd, 4), pm(r.log_lambda_r2_mean, r.log_lambda_r2_sd, 3)]), 2)}
    <div class="note" style="margin-top:12px">${C('sim.avg.read')}</div>

    <h3 style="margin-top:30px">${CT('sim.iso.title')}</h3><div class="prose">${C('sim.iso.intro')}</div>
    ${table(['Run', 'Separate exposure for every pair', 'Pooled exposure', 'How many times smaller'], isoRows.map((r) => [esc(r[0]), num(r[1], 4), num(r[2], 4), ratio(r[1], r[2])]))}

    <h3 style="margin-top:30px">${CT('sim.mis.title')}</h3><div class="prose">${C('sim.mis.intro')}</div>
    ${table(['Model and data', 'Method', 'Average for empty entries', 'Average for played entries'], Object.values(misGroups).map((r) => [esc(r.check), r.algo, num(r.z, 3), num(r.p, 3)]), 2)}

    <h3 style="margin-top:30px">${CT('sim.close.title')}</h3><div class="prose">${C('sim.close.intro')}</div>
    <div id="arrays"></div>
    <div class="note warn" style="margin-top:16px">${C('sim.init.note')}</div>
    <details><summary>${CT('sim.diff.summary')}</summary><div class="prose">${C('sim.diff.intro')}</div>
      ${table(['Model', 'Method', 'Dissertation', 'Re-run', 'Difference'], diffRows, 2)}
      <div class="prose" style="margin-top:12px">${C('sim.diff.outro')}</div></details>`;
  const algos = ['CAVI', 'Gibbs'];
  const box = (id, metric, log) => plot(root.querySelector('#' + id), algos.map((a) => {
    const rows = raw.filter((r) => r.algo === a && r[metric] !== null && r[metric] !== undefined).sort((x, y) => order(x.model) - order(y.model));
    return { type: 'box', name: a === 'CAVI' ? 'CAVI (fast, approximate)' : 'Gibbs (exact)', x: rows.map((r) => tickName(r.model)), y: rows.map((r) => r[metric]), boxpoints: 'all', jitter: 0.5, pointpos: 0,
      marker: { color: ALGO_COL[a], size: 3, opacity: 0.55 }, line: { color: ALGO_COL[a], width: 1.5 }, fillcolor: 'rgba(0,0,0,0)', hoverinfo: 'skip' };
  }), layout({ boxmode: 'group', showlegend: true, yaxis: log ? { type: 'log', title: 'mean squared error' } : { title: metric === 'log_lambda_r2' ? 'R-squared' : 'mean squared error' }, margin: { l: 62, r: 10, t: 10, b: 96 } }, { cat: true }));
  await Promise.all([box('bx-lam', 'lambda_mse', true), box('bx-pi', 'pi_mse', false), box('bx-r2', 'log_lambda_r2', false)]);
  arrayExplorer(root.querySelector('#arrays'), arrays);
}

function arrayExplorer(root, arrays) {
  if (!arrays) { root.innerHTML = '<p class="muted">The scatter data have not been exported yet (scripts/base_run_arrays.py).</p>'; return; }
  const keys = Object.keys(arrays.fits), nice = (k) => { const [m, a] = k.split('|'); return `${MODEL[m].label}, ${a === 'CAVI' ? 'CAVI' : a === 'Gibbs' ? 'Gibbs' : 'CAVI from a random start'}`; };
  root.innerHTML = `<label class="field" for="arr-sel">Choose a fit</label><select id="arr-sel" style="width:min(100%,420px)">${keys.map((k) => `<option value="${esc(k)}">${esc(nice(k))}</option>`).join('')}</select>
    <p class="note" id="arr-note" style="margin-top:12px"></p>
    <div class="grid3">${pframe('ar-l', `Estimated against true ${M('\\log\\lambda')}`, 'tall')}${pframe('ar-p', `Estimated against true ${M('\\pi')}`, 'tall')}${pframe('ar-t', 'Objective score at each step', 'tall')}</div>
    ${keys.some((k) => k.endsWith('|Gibbs')) ? '' : '<p class="muted">Gibbs fits are not in this export yet (run scripts/base_run_arrays.py without --cavi-only).</p>'}`;
  renderMath(root);
  const sel = root.querySelector('#arr-sel');
  const draw = () => {
    const k = sel.value, r = arrays.fits[k], [m] = k.split('|'), col = MODEL[m].color;
    const note = root.querySelector('#arr-note');
    note.innerHTML = `Error in ${SYM.lam}: ${num(r.lambda_mse, 3)}. ${SYM.r2lam}: ${num(r.log_lambda_r2, 3)}.${r.pi_mse !== undefined ? ` Error in ${SYM.pi}: ${num(r.pi_mse, 4)}.` : ''} ${r.trace.length} steps${k.endsWith('|CAVI') ? ', starting with every factor identical, as in the dissertation' : k.includes('random') ? ', which reached the 500-step limit' : ''}.`;
    renderMath(note);
    const L = r.lambda_points, lo = Math.min(...L.map((p) => Math.min(p[0], p[1]))), hi = Math.max(...L.map((p) => Math.max(p[0], p[1])));
    const sc = (pts) => ({ x: pts.map((p) => p[0]), y: pts.map((p) => p[1]), mode: 'markers', type: 'scattergl', marker: { size: 3, color: col, opacity: 0.4 }, hoverinfo: 'skip' });
    const diag = (a, b) => ({ x: [a, b], y: [a, b], mode: 'lines', line: { color: '#a8accb', dash: 'dot', width: 1 }, hoverinfo: 'skip' });
    plot(root.querySelector('#ar-l'), [sc(L), diag(lo, hi)], layout({ xaxis: { title: 'true value' }, yaxis: { title: 'estimate' } }));
    if (r.pi_points) plot(root.querySelector('#ar-p'), [sc(r.pi_points), diag(0, 1)], layout({ xaxis: { title: 'true value', range: [0, 1] }, yaxis: { title: 'estimate', range: [0, 1] } }));
    else root.querySelector('#ar-p').innerHTML = '<p class="muted" style="padding:24px">This model has no exposure probability.</p>';
    plot(root.querySelector('#ar-t'), [{ x: r.trace.map((_, i) => i + 1), y: r.trace, mode: 'lines', line: { color: col, width: 2 }, hoverinfo: 'skip' }], layout({ xaxis: { title: 'step' }, yaxis: { title: 'objective score' } }));
  };
  sel.addEventListener('change', draw); draw();
}

// ------------------------------------------------------------------ sandbox
function sandbox(root) {
  const st = { models: ['ZIPHPF', 'ZIPHPF_Pooled'], algo: 'CAVI', data: 'ZIPHPF_Pooled', U: 60, I: 200, K: 15, seed: 42, caviIters: 200, burn: 100, keep: 100, running: false };
  const range = (id, label, min, max, step) => `<label class="field" id="f-${id}">${label} <span class="val" id="v-${id}"></span><input type="range" id="s-${id}" min="${min}" max="${max}" step="${step}"></label>`;
  root.innerHTML = `
  <div class="card">
    <div class="pillrow" role="group" aria-label="Presets">
      <button class="pill" type="button" data-preset="exposure">Exposure recovery demonstration</button>
      <button class="pill" type="button" data-preset="all">All five models on their own data</button>
    </div>
    <div class="grid2" style="margin-top:18px">
      <div>
        <label class="field" for="sb-data">Data generated by</label>
        <select id="sb-data">${[['own', "Each fitted model's own assumptions"], ...MODEL_KEYS.map((k) => [k, MODEL[k].label])].map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select>
        <p class="field" style="margin:16px 0 8px;font-weight:700;font-size:.95rem">Models to fit</p>
        <div class="pillrow" id="sb-models">${MODEL_KEYS.map((k) => `<button class="pill" type="button" data-model="${k}" aria-pressed="false" title="${esc(MODEL[k].full)}">${MODEL[k].label}</button>`).join('')}</div>
        <p class="field" style="margin:16px 0 8px;font-weight:700;font-size:.95rem">Fitting method</p>
        <div class="pillrow" id="sb-algo"><button class="pill" type="button" data-algo="CAVI" aria-pressed="true">CAVI</button><button class="pill" type="button" data-algo="Gibbs" aria-pressed="false">Gibbs</button></div>
      </div>
      <div>
        ${range('U', 'Listeners', LIMITS.U.min, LIMITS.U.max, 5)}${range('I', 'Tracks', LIMITS.I.min, LIMITS.I.max, 10)}${range('K', `Hidden factors ${M('K')}`, LIMITS.K.min, LIMITS.K.max, 1)}
        ${range('C', 'Steps (at most)', LIMITS.caviIters.min, LIMITS.caviIters.max, 10)}
        <div id="f-gibbs" hidden>${range('B', 'Warm-up draws', LIMITS.gibbsBurn.min, LIMITS.gibbsBurn.max, 10)}${range('S', 'Kept draws', LIMITS.gibbsKeep.min, LIMITS.gibbsKeep.max, 10)}</div>
        <label class="field" for="s-seed">Random seed</label><input type="number" id="s-seed" min="1" max="99999" step="1" style="width:8em">
      </div>
    </div>
    <p id="sb-est" class="muted" aria-live="polite"></p>
    <p id="sb-err" class="err" role="alert"></p>
    <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
      <button class="btn" type="button" id="sb-run">Run simulation</button>
      <button class="btn ghost" type="button" id="sb-cancel" disabled>Cancel</button>
      <span id="sb-status" class="muted" aria-live="polite"></span>
    </div>
    <div class="progress" aria-hidden="true"><div id="sb-bar"></div></div>
  </div>
  <div id="sb-warn" class="note warn" style="margin-top:16px" hidden>${C('sim.gibbs.warning')}</div>
  <div id="sb-results" class="grid2" style="margin-top:16px"></div>`;
  renderMath(root);

  const q = (s) => $(root, s);
  const IDS = [['U', 'U'], ['I', 'I'], ['K', 'K'], ['C', 'caviIters'], ['B', 'burn'], ['S', 'keep']];
  const sync = () => {
    for (const [id, key] of IDS) { setTex(q('#v-' + id), String(st[key])); q('#s-' + id).value = st[key]; }
    q('#s-seed').value = st.seed; q('#sb-data').value = st.data;
    for (const b of $$(root, '[data-model]')) b.setAttribute('aria-pressed', String(st.models.includes(b.dataset.model)));
    for (const b of $$(root, '[data-algo]')) b.setAttribute('aria-pressed', String(b.dataset.algo === st.algo));
    q('#f-C').hidden = st.algo !== 'CAVI'; q('#f-gibbs').hidden = st.algo !== 'Gibbs'; q('#sb-warn').hidden = st.algo !== 'Gibbs';
    validate();
  };
  function validate() {
    if (!st.models.length) { q('#sb-err').textContent = 'Choose at least one model.'; q('#sb-est').textContent = ''; q('#sb-run').disabled = true; return false; }
    let total = 0; const errs = new Set();
    for (const m of st.models) {
      const c = checkJob({ algo: st.algo, model: m, U: st.U, I: st.I, K: st.K, caviIters: st.caviIters, burn: st.burn, keep: st.keep });
      if (!c.ok) c.errors.forEach((e) => errs.add(e)); else total += c.estMs;
    }
    q('#sb-err').textContent = [...errs].join(' ');
    q('#sb-est').innerHTML = errs.size ? '' : `Estimated time: ${total < 100 ? 'under ' + M('0.1') : 'about ' + M((total / 1000).toFixed(1))} seconds on a fast laptop. Phones are usually 2 to 4 times slower. Each model is limited to roughly ${M((BUDGET_MS / 1000).toFixed(1))} seconds.`;
    renderMath(q('#sb-est'));
    q('#sb-run').disabled = st.running || errs.size > 0;
    return errs.size === 0;
  }
  for (const [id, key] of [...IDS, ['seed', 'seed']]) {
    q('#s-' + id).addEventListener('input', (e) => { const v = parseInt(e.target.value, 10); if (Number.isFinite(v)) st[key] = v; sync(); });
  }
  q('#sb-data').addEventListener('change', (e) => { st.data = e.target.value; sync(); });
  q('#sb-models').addEventListener('click', (e) => { const b = e.target.closest('[data-model]'); if (!b) return; const m = b.dataset.model; st.models = st.models.includes(m) ? st.models.filter((x) => x !== m) : MODEL_KEYS.filter((k) => st.models.includes(k) || k === m); sync(); });
  q('#sb-algo').addEventListener('click', (e) => { const b = e.target.closest('[data-algo]'); if (!b) return; st.algo = b.dataset.algo; sync(); });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-preset]'); if (!b) return;
    if (b.dataset.preset === 'exposure') Object.assign(st, { models: ['ZIPHPF', 'ZIPHPF_Pooled'], data: 'ZIPHPF_Pooled', algo: 'CAVI', U: 60, I: 200, K: 15, caviIters: 200 });
    else Object.assign(st, { models: [...MODEL_KEYS], data: 'own', algo: 'CAVI', U: 40, I: 150, K: 10, caviIters: 150 });
    sync();
  });

  const out = q('#sb-results'), bar = q('#sb-bar'), status = q('#sb-status');
  const setRunning = (on) => { st.running = on; q('#sb-cancel').disabled = !on; validate(); };
  function ensureWorker() {
    if (worker) return worker;
    worker = new Worker(new URL('../../worker/sim-worker.js', import.meta.url), { type: 'module' });
    worker.onerror = (e) => { status.textContent = ''; q('#sb-err').textContent = 'The simulation worker failed to start. If you opened this page as a file, serve it over http instead (python3 -m http.server).'; setRunning(false); console.error(e); };
    return worker;
  }
  function onMsg(e) {
    const m = e.data;
    if (m.type === 'progress') { bar.style.width = `${((m.job + m.iter / m.maxIter) / m.jobs) * 100}%`; status.textContent = `${MODEL[st.models[m.job]].label}: ${m.phase ? m.phase + ' draw ' : 'step '}${m.iter} of ${m.maxIter}`; }
    else if (m.type === 'jobdone') addCard(m.result);
    else if (m.type === 'done') { bar.style.width = '100%'; status.textContent = 'Finished.'; setRunning(false); }
    else if (m.type === 'cancelled') { status.textContent = 'Cancelled.'; setRunning(false); }
    else if (m.type === 'error') { q('#sb-err').textContent = m.errors.join(' '); status.textContent = ''; setRunning(false); }
  }
  q('#sb-run').addEventListener('click', () => {
    if (!validate()) return;
    out.innerHTML = ''; bar.style.width = '0'; status.textContent = 'Starting...'; q('#sb-err').textContent = '';
    let w; try { w = ensureWorker(); } catch (e) { q('#sb-err').textContent = 'This browser cannot run the simulation worker.'; return; }
    w.onmessage = onMsg;
    setRunning(true);
    w.postMessage({ cmd: 'run', jobs: st.models.map((model) => ({ model, algo: st.algo })), dataModel: st.data, U: st.U, I: st.I, K: st.K, seed: st.seed,
      cavi: { maxIter: st.caviIters }, gibbs: { burn: st.burn, keep: st.keep } });
  });
  q('#sb-cancel').addEventListener('click', () => worker && worker.postMessage({ cmd: 'cancel' }));

  function addCard(r) {
    const id = `${r.model}-${r.algo}-${out.children.length}`, mt = r.metrics, col = MODEL[r.model].color;
    const card = document.createElement('article'); card.className = 'card';
    const stopped = r.converged === true ? ' (settled)' : r.converged === false ? ' (reached the step limit)' : '';
    card.innerHTML = `<h3><span class="swatch" style="background:${col}"></span>${MODEL[r.model].label} <span class="muted" style="font-weight:500">${r.algo}${r.dataModel !== r.model ? ', data from ' + MODEL[r.dataModel].label : ''}</span></h3>
      <dl class="kv"><dt>Error in ${SYM.lam}</dt><dd>${num(mt.lambdaMSE, 3)}</dd><dt>${SYM.r2lam}</dt><dd>${num(mt.logLambdaR2, 3)}</dd>
      ${mt.piMSE !== undefined ? `<dt>Error in ${SYM.pi}</dt><dd>${num(mt.piMSE, 4)}</dd><dt>${M('R^2')} of ${SYM.pi}</dt><dd>${num(mt.piR2, 3)}</dd>` : ''}
      <dt>${r.algo === 'CAVI' ? 'Steps' : 'Draws'}</dt><dd>${M(String(r.nIter))}${stopped}</dd><dt>Time taken</dt><dd>${M((r.ms / 1000).toFixed(2))} seconds</dd></dl>
      ${r.piNote ? `<p class="note">${esc(r.piNote)}.</p>` : ''}
      ${pframe(id + '-l', `Estimated against true ${M('\\log\\lambda')}`)}
      ${r.piPoints ? pframe(id + '-p', `Estimated against true ${M('\\pi')}`) : ''}
      ${pframe(id + '-t', 'Objective score at each step')}`;
    out.appendChild(card); renderMath(card);
    const L = r.lambdaPoints, lo = Math.min(...L.map((p) => Math.min(p[0], p[1]))), hi = Math.max(...L.map((p) => Math.max(p[0], p[1])));
    const sc = (pts) => ({ x: pts.map((p) => p[0]), y: pts.map((p) => p[1]), mode: 'markers', type: 'scattergl', marker: { size: 4, color: col, opacity: 0.45 }, hoverinfo: 'skip' });
    const diag = (a, b) => ({ x: [a, b], y: [a, b], mode: 'lines', line: { color: '#a8accb', dash: 'dot', width: 1 }, hoverinfo: 'skip' });
    plot(card.querySelector(`#${id}-l`), [sc(L), diag(lo, hi)], layout({ xaxis: { title: 'true value' }, yaxis: { title: 'estimate' } }));
    if (r.piPoints) plot(card.querySelector(`#${id}-p`), [sc(r.piPoints), diag(0, 1)], layout({ xaxis: { title: 'true value', range: [0, 1] }, yaxis: { title: 'estimate', range: [0, 1] } }));
    plot(card.querySelector(`#${id}-t`), [{ x: r.trace.map((_, i) => i + 1), y: r.trace, mode: 'lines', line: { color: col, width: 2 }, hoverinfo: 'skip' }],
      layout({ xaxis: { title: 'step' }, yaxis: { title: r.algo === 'CAVI' ? 'objective score' : 'log-likelihood' },
        shapes: r.algo === 'Gibbs' ? [{ type: 'line', x0: st.burn, x1: st.burn, yref: 'paper', y0: 0, y1: 1, line: { color: '#8b93c4', dash: 'dash' } }] : [] }));
  }
  sync();
}

// ------------------------------------------------------------------ page
function render(root) {
  root.innerHTML = `
  <section>
    <h1 style="font-size:clamp(2rem,5vw,3.4rem)">${CT('sim.title')}</h1>
    <div class="lede prose">${C('sim.intro')}</div>
  </section>

  <section>
    <h2>${CT('sim.setup.title')}</h2>
    <div class="prose">${C('sim.setup.intro')}</div>
    ${table(['Setting', 'Value', 'Meaning'], PARAMS.map((p) => [esc(p[0]), M(p[1]), esc(p[2])]), 99)}
    <div class="note warn" style="margin-top:12px">${C('sim.setup.burn')}</div>
  </section>

  <section id="canon-section">
    <h2>${CT('sim.results.title')}</h2>
    <div class="prose">${C('sim.results.intro')}</div>
    <div id="canon"><p class="muted">Loading the results...</p></div>
  </section>

  <section>
    <h2>${CT('sim.sandbox.title')}</h2>
    <div class="prose">${C('sim.sandbox.intro')}${C('sim.sandbox.how')}${C('sim.sandbox.engine')}</div>
    <div id="sandbox"></div>
  </section>

  <section>
    <h2>${CT('sim.scale.title')}</h2>
    <div class="prose">${C('sim.scale.intro')}</div>
    <div class="grid2">
      <div class="card">${pframe('scale-plot', 'Seconds per Gibbs step, by model and number of hidden factors', 'tall')}</div>
      <div>${table(['Model', 'Memory, 50 factors', 'Memory, 100 factors'], MODEL_KEYS.map((k) => [swatch(k), num(MEM.K50[k], 1) + ' GB', num(MEM.K100[k], 1) + ' GB']))}
        <p class="muted" style="margin-top:8px;font-size:.92rem">${CT('sim.mem.note')}</p></div>
    </div>
    <div class="note" style="margin-top:16px">${C('sim.scale.read')}</div>
    <h3 style="margin-top:28px">${CT('sim.cavi.title')}</h3>
    ${table(['Model', 'Steps', 'Wall time (minutes:seconds)', 'Seconds per step', 'Stopped because'], CAVI100.map((r) => [swatch(r[0]), M(String(r[1])), M(r[2].replace(':', '\\!:\\!')), num(r[3], 2), r[4] ? 'it settled' : 'it hit the step limit']), 1)}
    <p class="muted" style="margin-top:8px;font-size:.95rem">${CT('sim.cavi.note')}</p>
  </section>`;
  sandbox($(root, '#sandbox'));
  const ks = MODEL_KEYS;
  renderMath(root);
  return Promise.all([canonical($(root, '#canon')), plot($(root, '#scale-plot'), [
    { x: ks.map(tickName), y: ks.map((k) => GIBBS.K50[k]), type: 'bar', name: '50 hidden factors', marker: { color: '#8b93c4' }, hoverinfo: 'skip' },
    { x: ks.map(tickName), y: ks.map((k) => GIBBS.K100[k]), type: 'bar', name: '100 hidden factors', marker: { color: COLOR.violet }, hoverinfo: 'skip' }],
    layout({ barmode: 'group', showlegend: true, yaxis: { title: 'seconds per step' }, margin: { l: 56, r: 10, t: 10, b: 84 } }, { cat: true }))]);
}
function cleanup() { if (worker) { worker.terminate(); worker = null; } }
export default { title: 'Simulation', render, cleanup };
