// Headless smoke test of the site in jsdom: every page renders, widgets respond, the sandbox runs end to end
// (with a fake Worker that runs the real engine/job.js), and every file the HTML/CSS refers to exists.
// This checks logic and wiring, NOT layout or visuals: look at the site in a real browser too.
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'site');
let JSDOM;
try { ({ JSDOM } = await import('jsdom')); } catch { ({ JSDOM } = await import(pathToFileURL(process.env.JSDOM_PATH || '/home/claude/_vendor/node_modules/jsdom/lib/api.js').href)); }

let fails = 0;
const report = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${d}`); };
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
}

// ---- DOM + fakes
const dom = new JSDOM(fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace(/<script[^>]*><\/script>/g, ''), { url: 'http://localhost/', pretendToBeVisual: true });
const { window } = dom;
const errors = [];
const origErr = console.error; console.error = (...a) => { errors.push(a.map(String).join(' ')); };
Object.assign(globalThis, { window, document: window.document, location: window.location, getComputedStyle: window.getComputedStyle.bind(window) });
window.scrollTo = () => {};
const ctxProxy = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
window.HTMLCanvasElement.prototype.getContext = () => ctxProxy;
const plotCalls = [];
globalThis.Plotly = { react: (el, data, lay) => { plotCalls.push({ el, data, lay }); el.setAttribute('data-plotted', '1'); return Promise.resolve(); } };
globalThis.katex = { render: (tex, el) => { el.textContent = tex; } };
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

const go = async (route) => { window.location.hash = route; await sleep(150); };
const $ = (s) => document.querySelector(s), $$ = (s) => Array.from(document.querySelectorAll(s));
const input = (el, v) => { el.value = String(v); el.dispatchEvent(new window.Event('input', { bubbles: true })); };

await import(pathToFileURL(path.join(root, 'js/app.js')).href);
await sleep(300);

// ---- Home
report('home renders hero, grid canvas and 3 result cards', !!$('h1') && /two different things/.test($('h1').textContent) && !!$('canvas') && $$('.shelf .card').length === 3);
{
  const btn = $('.hero-grid button'), before = $('.readout').textContent;
  btn.click();
  report('home: reveal toggle flips state and text', btn.getAttribute('aria-pressed') === 'true' && $('.readout').textContent !== before && /never encountered/.test($('.readout').textContent), $('.readout').textContent.slice(0, 90));
}
report('nav marks Home current', $('nav a[aria-current="page"]')?.dataset.route === '');

// ---- Math
await go('#/math'); await sleep(200);
report('math: five models in the selector', $$('#model-select option').length === 5);
for (const opt of $$('#model-select option')) {
  const sel = $('#model-select'); sel.value = opt.value; sel.dispatchEvent(new window.Event('change', { bubbles: true }));
  const txt = $('#model-panel').textContent;
  report(`math: ${opt.value} panel has equations and no 'undefined'`, $$('#model-panel .tex').length >= 6 && !/undefined|NaN/.test(txt) && /Gibbs/.test(txt), `${$$('#model-panel .tex').length} equations`);
}
report('math: beta widget plots and shows 0.333 to 0.500 for Beta(2,3)', /0\.333 to 0\.500/.test($('#beta-read').textContent) && !!$('#beta-plot').getAttribute('data-plotted'), $('#beta-read').textContent.replace(/\s+/g, ' ').slice(0, 100));
{
  const n = plotCalls.length; input($('#a'), 5); await sleep(60);
  report('math: moving a slider redraws and updates readouts', plotCalls.length > n && /0\.4\d\d|0\.5\d\d/.test($('#beta-read').textContent) && $('#va').textContent === '5.0', $('#beta-read').textContent.replace(/\s+/g, ' ').slice(0, 110));
  input($('#l'), 3); input($('#q'), 0.8); await sleep(60);
  const pz = Math.exp(-3) * 0.8 + 0.2;
  report('math: gate widget P(zero) matches the formula', $('#gate-read').textContent.includes(pz.toFixed(3)), `expected ${pz.toFixed(3)}`);
}

// ---- Simulation: presets, run, results, cancel, limits
await go('#/simulation'); await sleep(250);
report('simulation: static tables and scale plot render', $$('table').length >= 5 && $('#scale-plot').getAttribute('data-plotted') === '1');
{
  $('[data-preset="exposure"]').click(); await sleep(30);
  report('sandbox: estimate shown, no error, Run enabled', /Estimated time/.test($('#sb-est').textContent) && $('#sb-err').textContent === '' && !$('#sb-run').disabled, $('#sb-est').textContent.slice(0, 70));
  $('#sb-run').click();
  const ok = await waitFor(() => /Finished/.test($('#sb-status').textContent));
  const cards = $$('#sb-results .card');
  report('sandbox: exposure demo finishes with 2 result cards', ok && cards.length === 2, $('#sb-status').textContent);
  const txt = $('#sb-results').textContent;
  const piMSE = [...txt.matchAll(/π mean squared error([0-9.]+)/g)].map((m) => parseFloat(m[1]));
  report('sandbox: pooled has lower exposure error than ZIP-HPF', piMSE.length === 2 && piMSE[1] < piMSE[0], `ZIP-HPF ${piMSE[0]}, Pooled ${piMSE[1]}`);
  report('sandbox: each card draws rate, exposure and trace plots', cards.every((c) => c.querySelectorAll('[data-plotted="1"]').length === 3));
  report('sandbox: no NaN/undefined in results', !/NaN|undefined/.test(txt) || /n\/a/.test(txt) && !/undefined/.test(txt));
}
{
  // Gibbs path, small
  $('[data-algo="Gibbs"]').click(); input($('#s-U'), 20); input($('#s-I'), 60); input($('#s-K'), 4); input($('#s-B'), 20); input($('#s-S'), 20); await sleep(30);
  $('#sb-run').click();
  const ok = await waitFor(() => /Finished/.test($('#sb-status').textContent));
  report('sandbox: Gibbs run finishes', ok && $$('#sb-results .card').length === 2, $('#sb-status').textContent);
  // limits
  input($('#s-U'), 60); input($('#s-I'), 200); input($('#s-K'), 20); input($('#s-B'), 200); input($('#s-S'), 200); await sleep(30);
  report('sandbox: oversize Gibbs run is blocked with a reason', $('#sb-run').disabled && /budget/.test($('#sb-err').textContent), $('#sb-err').textContent.slice(0, 90));
  // cancel
  input($('#s-U'), 40); input($('#s-I'), 150); input($('#s-K'), 12); input($('#s-B'), 100); input($('#s-S'), 100); await sleep(30);
  $('#sb-run').click(); await sleep(80); $('#sb-cancel').click();
  const c = await waitFor(() => /Cancelled/.test($('#sb-status').textContent), 8000);
  report('sandbox: cancel stops a running job', c && !$('#sb-run').disabled, $('#sb-status').textContent);
  $('#sb-models [data-model="ZIPHPF"]').click(); $('#sb-models [data-model="ZIPHPF_Pooled"]').click(); await sleep(30);
  report('sandbox: deselecting all models blocks Run', $('#sb-run').disabled && /at least one/.test($('#sb-err').textContent));
}

// ---- Last.fm and About
await go('#/lastfm');
report('lastfm: states clearly that results are pending', /Status/.test($('.note').textContent) && /Nothing here is a mock-up/.test($('.note').textContent) && $$('.tag.todo').length === 4);
await go('#/about');
report('about: email, LinkedIn, GitHub and CV links', !!$('a[href="mailto:anais.lachon.lth@gmail.com"]') && !!$('a[href="https://www.linkedin.com/in/anaislachon"]') && !!$('a[href="https://github.com/sianapolis"]') && !!$('a[href="assets/CV.pdf"]'));
report('about: no phone number published', !/\+?44\s?7\d{3}|07\d{9}/.test(document.body.textContent));
await go('#/nonexistent'); report('unknown route falls back to home', /two different things/.test($('h1').textContent));

console.error = origErr;
report('no console errors during the run', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(fails ? `\n${fails} FAILED` : '\nall site smoke tests passed');
process.exit(fails ? 1 : 0);
