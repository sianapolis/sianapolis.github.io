// Headless smoke test of the site in jsdom: every page renders with the REAL KaTeX, widgets respond, the sandbox runs end to end
// (a fake Worker runs the real engine/job.js), no maths symbol is typed as Unicode, no plot label contains a symbol, and every file
// the HTML/CSS refers to exists. Checks logic and wiring, NOT layout or looks: view the site in a browser too.
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import katex from './katex_loader.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
let JSDOM;
try { ({ JSDOM } = await import('jsdom')); } catch { ({ JSDOM } = await import(pathToFileURL(process.env.JSDOM_PATH || '/home/claude/_vendor/node_modules/jsdom/lib/api.js').href)); }

let fails = 0;
const report = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${String(d).slice(0, 160)}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, ms = 20000) { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return true; await sleep(25); } return false; }

// ---- static references exist
{
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), css = fs.readFileSync(path.join(root, 'css/site.css'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="([^"#][^"]*)"/g)].map((m) => m[1]).filter((u) => !/^(https?:|mailto:)/.test(u)).map((u) => path.join(root, u))
    .concat([...css.matchAll(/url\("([^"]+)"\)/g)].map((m) => path.join(root, 'css', m[1])));
  const missing = refs.filter((p) => !fs.existsSync(p));
  report('every file referenced by index.html and site.css exists', missing.length === 0, missing.join(', ') || `${refs.length} references`);
  const km = fs.readFileSync(path.join(root, 'vendor/katex/katex.min.css'), 'utf8').match(/fonts\/[^)"']+\.woff2/g) || [];
  report('KaTeX woff2 fonts present', km.every((f) => fs.existsSync(path.join(root, 'vendor/katex', f))), `${new Set(km).size} fonts`);
  report('CSS hides elements with the hidden attribute (the bug that kept the CAVI slider visible)', /\[hidden\]\s*\{\s*display:\s*none\s*!important/.test(css));
}

// ---- DOM + fakes (KaTeX is the real one)
const dom = new JSDOM(fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/<script[^>]*><\/script>/g, ''), { url: 'http://localhost/', pretendToBeVisual: true });
const { window } = dom;
const errors = [], warnings = [];
const origErr = console.error, origWarn = console.warn; console.error = (...a) => { errors.push(a.map(String).join(' ')); }; console.warn = (...a) => { warnings.push(a.map(String).join(' ')); };
Object.assign(globalThis, { window, document: window.document, location: window.location, getComputedStyle: window.getComputedStyle.bind(window) });
window.scrollTo = () => {};
const ctxProxy = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
window.HTMLCanvasElement.prototype.getContext = () => ctxProxy;
const plotCalls = [];
globalThis.Plotly = { react: (el, data, lay) => { plotCalls.push({ el, data, lay }); el.setAttribute('data-plotted', '1'); return Promise.resolve(); } };
globalThis.katex = katex;
globalThis.fetch = async (u) => { const f = fileURLToPath(String(u)); if (!fs.existsSync(f)) return { ok: false }; const t = fs.readFileSync(f, 'utf8'); return { ok: true, text: async () => t, json: async () => JSON.parse(t) }; };
const { runJob } = await import(pathToFileURL(path.join(root, 'engine/job.js')).href);
class FakeWorker {
  constructor() { this.cancelled = false; this.onmessage = null; }
  postMessage(m) {
    if (m.cmd === 'cancel') { this.cancelled = true; return; }
    if (m.cmd !== 'run') return;
    this.cancelled = false;
    runJob(m, { post: (x) => setTimeout(() => this.onmessage && this.onmessage({ data: x }), 0), isCancelled: () => this.cancelled, yieldFn: () => new Promise((r) => setTimeout(r, 0)) });
  }
  terminate() {}
}
globalThis.Worker = FakeWorker;

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const go = async (route) => { window.location.hash = route; await sleep(200); };
const input = (el, v) => { el.value = String(v); el.dispatchEvent(new window.Event('input', { bubbles: true })); };
const texOf = (el) => { const a = el && el.querySelector('annotation'); return a ? a.textContent : (el ? el.textContent : ''); };
const SYMBOLS = /[\u0370-\u03ff\u1f00-\u1fff\u00d7\u00b1\u00b2\u00b3\u2070-\u209f\u00b0\u2248\u2264\u2265\u2260\u2192\u2190\u2212\u2211\u220f\u221a\u221e\u221d\u2202\u2207\u2208\u222b]/;
const plainText = (root) => { const c = root.cloneNode(true); c.querySelectorAll('.tex, .katex, script, style').forEach((e) => e.remove()); return c.textContent; };
const pages = {};   // route -> { symbolsFound }
const audit = (route) => { const bad = plainText(document.body).match(SYMBOLS); pages[route] = { bad: bad ? bad[0] : null, mathErrors: $$('.katex-error').length, missing: $$('.missing').length }; };

await import(pathToFileURL(path.join(root, 'js/app.js')).href);
await sleep(400);

// ---- Home
report('home: hero, grid canvas and three result cards from copy.md', /two different things/.test($('h1').textContent) && !!$('canvas') && $$('.shelf .card').length === 3);
report('home: result statistics typeset as maths', $$('.stat .katex').length === 3, $$('.stat').map((s) => texOf(s)).join(' | '));
{
  const btn = $('.hero-grid button'), before = $('.readout').textContent;
  btn.click();
  report('home: reveal toggle flips state and text', btn.getAttribute('aria-pressed') === 'true' && $('.readout').textContent !== before && /never encountered/.test($('.readout').textContent), $('.readout').textContent);
}
report('home: brand and nav come from copy.md', /Exposure-aware/.test($('.brand').textContent) && $$('nav a').map((a) => a.textContent).join(',') === 'Home,Math,Simulation,Last.fm,About', $$('nav a').map((a) => a.textContent).join(','));
report('footer no longer mentions Spotify', !/spotify/i.test($('footer').textContent));
audit('home');

// ---- Math
await go('#/math');
{
  const expected = ['Poisson Matrix Factorisation (PF)', 'Hierarchical Poisson Matrix Factorisation (HPF)', 'Zero-Inflated Poisson Matrix Factorisation (ZIP-MF)',
    'Zero-Inflated Hierarchical Poisson Matrix Factorisation (ZIP-HPF)', 'Zero-Inflated Hierarchical Poisson Matrix Factorisation with Pooled Exposure (ZIP-HPF Pooled)'];
  const got = $$('#model-select option').map((o) => o.textContent);
  report('math: dropdown shows the five full, capitalised model names', JSON.stringify(got) === JSON.stringify(expected), got.join(' | '));
  const heads = ['What the model assumes', 'A trick that makes the calculation manageable', 'Fast approximate fitting (CAVI)', 'Exact fitting by sampling (Gibbs)', 'From the fitted model to a recommendation'];
  for (const opt of $$('#model-select option')) {
    const sel = $('#model-select'); sel.value = opt.value; sel.dispatchEvent(new window.Event('change', { bubbles: true }));
    const hs = $$('#model-panel .rowhead').map((h) => h.textContent), helpers = $$('#model-panel .helper').length;
    report(`math: ${opt.value}: CAVI comes before Gibbs, helper boxes beside formulas`, JSON.stringify(hs) === JSON.stringify(heads) && helpers >= 4 && $$('#model-panel .eqrow.has-help').length === helpers && $$('#model-panel .katex-error').length === 0, `${helpers} helper boxes, ${$$('#model-panel .katex').length} maths objects`);
  }
  report('math: no maths error anywhere on the page', $$('.katex-error').length === 0 && $$('.missing').length === 0);
  report('math: first demonstration explains itself (how, what to look for, key, closing note)', /What the sliders do/.test($('#beta-widget').textContent) && /What to look for/.test($('#beta-widget').textContent) && /before seeing the pair/.test($('#beta-widget').textContent) && /where the average belief can end up/.test($('#beta-widget').textContent) && /stuck|escapes the limit/.test($('#beta-widget').parentElement.textContent));
  report('math: beta widget plots and shows the 0.333 to 0.5 band for Beta(2,3)', texOf($('#r-lo')) === '0.333' && texOf($('#r-hi')) === '0.500' && texOf($('#r-w')) === '0.167' && $('#beta-plot').getAttribute('data-plotted') === '1', `${texOf($('#r-lo'))} to ${texOf($('#r-hi'))}`);
  const n = plotCalls.length; input($('#a'), 5); await sleep(60);
  report('math: moving a slider redraws and updates the numbers (in maths type)', plotCalls.length > n && texOf($('#r-lo')) === '0.556' && texOf($('#v-a')) === '5.0', `${texOf($('#r-lo'))}`);
  report('math: second demonstration labels the grey and violet bar and explains what to look for', /grey: the listener was never exposed/.test($('#gate-widget').textContent) && /violet: exposed, but the Poisson process gave no plays/.test($('#gate-widget').textContent) && /What to look for/.test($('#gate-widget').textContent));
  input($('#l'), 3); input($('#q'), 0.8); await sleep(60);
  const pz = Math.exp(-3) * 0.8 + 0.2;
  report('math: gate widget chance of zero plays matches the formula', texOf($('#g-p0')) === pz.toFixed(3), `${texOf($('#g-p0'))} expected ${pz.toFixed(3)}`);
  const g = plotCalls.filter((c) => c.el.id === 'gate-plot').at(-1);
  report('math: gate plot keeps the falling curve visible (y range follows the gated score)', g.lay.yaxis.range && g.lay.yaxis.range[1] < 5, JSON.stringify(g.lay.yaxis.range));
}
audit('math');

// ---- Simulation
await go('#/simulation');
await waitFor(() => $('#canon table') && $('#arrays select'));
report('simulation: result tables and scale plot render', $$('#canon table').length >= 4 && $('#scale-plot').getAttribute('data-plotted') === '1', `${$$('table').length} tables`);
{
  const boxes = plotCalls.filter((c) => c.data.some((t) => t.type === 'box'));
  report('simulation: three box plots with CAVI and Gibbs', boxes.length >= 3 && boxes.every((c) => c.data.length === 2), `${boxes.length} box plots`);
  const t = $('#canon').textContent.replace(/(\d)\\times/g, '$1x');
  const texts = $$('#canon .tex').map((e) => e.getAttribute('data-tex')).join(' ');
  report('simulation: isolation table shows re-run, fresh-dataset and Table 2 ratios', /18\.2\\times/.test(texts) && /19\.9\\times|20\.0\\times/.test(texts) && /20\.7\\times/.test(texts) && /9\.7\\times/.test(texts) && /12\.0\\times/.test(texts), (texts.match(/\d+\.\d\\times/g) || []).join(' '));
  report('simulation: differences table flags ZIP-MF Gibbs +6.0', /(^| )6\.0( |$)/.test(texts), '');
  report('simulation: misspecification table shows the 0.337 floor and 0.500 ceiling', /(^| )0\.337( |$)/.test(texts) && /(^| )0\.500( |$)/.test(texts));
  report('simulation: every number in the results tables is typeset by KaTeX', $$('#canon td.n .katex, #canon td .katex').length > 60, `${$$('#canon td .katex').length} typeset cells`);
  const sel = $('#arr-sel'); report('simulation: scatter explorer lists 10 fits', sel.options.length === 10);
  const n0 = plotCalls.length; sel.value = 'HPF|CAVI_random_start'; sel.dispatchEvent(new window.Event('change', { bubbles: true })); await sleep(40);
  report('simulation: choosing a fit redraws and updates the note', plotCalls.length >= n0 + 2 && /500-step limit/.test($('#arr-note').textContent), plainText($('#arr-note')));
}
{
  report('sandbox: CAVI mode shows the steps slider, hides the Gibbs sliders and the warning', !$('#f-C').hidden && $('#f-gibbs').hidden && $('#sb-warn').hidden);
  $('[data-algo="Gibbs"]').click(); await sleep(30);
  report('sandbox: Gibbs mode hides the CAVI steps slider, shows warm-up and kept-draw sliders and the warning box', $('#f-C').hidden && !$('#f-gibbs').hidden && !$('#sb-warn').hidden && /noisier and less accurate/.test($('#sb-warn').textContent), $('#sb-warn').textContent.slice(0, 60));
  report('sandbox: the warning sits between the controls and the results', $('#sb-warn').compareDocumentPosition($('#sb-results')) & 4 && $('#sb-warn').previousElementSibling.classList.contains('card'));
  $('[data-algo="CAVI"]').click(); await sleep(30);
  report('sandbox: back in CAVI mode the steps slider returns and the warning goes', !$('#f-C').hidden && $('#sb-warn').hidden);
  $('[data-preset="exposure"]').click(); await sleep(30);
  report('sandbox: estimate shown, no error, Run enabled', /Estimated time/.test($('#sb-est').textContent) && $('#sb-err').textContent === '' && !$('#sb-run').disabled, plainText($('#sb-est')));
  $('#sb-run').click();
  const ok = await waitFor(() => /Finished/.test($('#sb-status').textContent));
  const cards = $$('#sb-results .card');
  report('sandbox: exposure demonstration finishes with 2 result cards', ok && cards.length === 2, $('#sb-status').textContent);
  const piErr = cards.map((c) => { const dt = $$('dt', c).find((d) => /^Error in/.test(d.textContent) && texOf($('.tex', d)) === '\\pi'); return dt ? parseFloat(texOf(dt.nextElementSibling)) : NaN; });
  report('sandbox: pooled has lower exposure error than ZIP-HPF', piErr.length === 2 && piErr[1] < piErr[0], `ZIP-HPF ${piErr[0]}, Pooled ${piErr[1]}`);
  report('sandbox: each card draws rate, exposure and trace plots', cards.every((c) => c.querySelectorAll('[data-plotted="1"]').length === 3));
  report('sandbox: result numbers are typeset as maths and no maths error', $$('#sb-results dd .katex').length >= 12 && $$('#sb-results .katex-error').length === 0);
  $('[data-algo="Gibbs"]').click(); input($('#s-U'), 20); input($('#s-I'), 60); input($('#s-K'), 4); input($('#s-B'), 20); input($('#s-S'), 20); await sleep(30);
  $('#sb-run').click();
  const ok2 = await waitFor(() => /Finished/.test($('#sb-status').textContent));
  report('sandbox: Gibbs run finishes', ok2 && $$('#sb-results .card').length === 2, $('#sb-status').textContent);
  input($('#s-U'), 60); input($('#s-I'), 200); input($('#s-K'), 20); input($('#s-B'), 200); input($('#s-S'), 200); await sleep(30);
  report('sandbox: oversize Gibbs run is blocked with a reason', $('#sb-run').disabled && /budget/.test($('#sb-err').textContent), $('#sb-err').textContent);
  input($('#s-U'), 40); input($('#s-I'), 150); input($('#s-K'), 12); input($('#s-B'), 100); input($('#s-S'), 100); await sleep(30);
  $('#sb-run').click(); await sleep(80); $('#sb-cancel').click();
  report('sandbox: cancel stops a running job', await waitFor(() => /Cancelled/.test($('#sb-status').textContent), 8000) && !$('#sb-run').disabled, $('#sb-status').textContent);
  $('#sb-models [data-model="ZIPHPF"]').click(); $('#sb-models [data-model="ZIPHPF_Pooled"]').click(); await sleep(30);
  report('sandbox: deselecting all models blocks Run', $('#sb-run').disabled && /at least one/.test($('#sb-err').textContent));
}
audit('simulation');

// ---- Last.fm and About
await go('#/lastfm');
report('lastfm: states clearly that results are pending', /Nothing here is a mock-up/.test($('.note').textContent) && $$('.tag.todo').length === 4);
audit('lastfm');
await go('#/about');
report('about: email, LinkedIn, GitHub and CV links', !!$('a[href="mailto:anais.lachon.lth@gmail.com"]') && !!$('a[href="https://www.linkedin.com/in/anaislachon"]') && !!$('a[href="https://github.com/sianapolis"]') && !!$('a[href="assets/CV.pdf"]'));
report('about: no phone number published', !/\+?44\s?7\d{3}|07\d{9}/.test(document.body.textContent));
audit('about');
await go('#/nonexistent'); report('unknown route falls back to home', /two different things/.test($('h1').textContent));

// ---- cross-page rules
for (const [route, p] of Object.entries(pages)) {
  report(`rules: ${route}: no maths symbol typed as Unicode, no maths error, no missing text`, !p.bad && p.mathErrors === 0 && p.missing === 0, p.bad ? `found "${p.bad}"` : `${p.mathErrors} maths errors, ${p.missing} missing`);
}
{
  const texts = [];
  for (const c of plotCalls) { texts.push(JSON.stringify(c.lay), ...c.data.map((t) => String(t.name || ''))); }
  const bad = texts.join(' ').match(SYMBOLS);
  report(`rules: no symbol inside any of the ${plotCalls.length} plots (axis titles, legends and trace names are plain words)`, !bad, bad ? `found "${bad[0]}"` : '');
  const fonts = plotCalls.every((c) => /KaTeX_Main/.test(c.lay.xaxis.tickfont.family) || c.lay.xaxis.tickfont.family.startsWith('Figtree'));
  report('rules: plot tick numbers use the KaTeX font (words use the site font)', fonts);
}
console.error = origErr; console.warn = origWarn;
report('no console errors during the run', errors.length === 0, errors.slice(0, 3).join(' | '));
report('no missing-text warnings', !warnings.some((w) => /missing copy key/.test(w)), warnings.filter((w) => /missing copy key/.test(w)).slice(0, 3).join(' | '));
console.log(fails ? `\n${fails} FAILED` : '\nall site tests passed');
process.exit(fails ? 1 : 0);
