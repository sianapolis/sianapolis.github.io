// Small shared helpers: escaping, math rendering, lazy Plotly, plot theme, model palette, special functions.
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (root, sel) => root.querySelector(sel);
export const $$ = (root, sel) => Array.from(root.querySelectorAll(sel));

// ---- math: write M('\\theta_{uk}') inline and D('...') for display; call renderMath(root) after inserting HTML
export const M = (tex) => `<span class="tex" data-tex="${esc(tex)}"></span>`;
export const D = (tex) => `<div class="eq"><div class="tex" data-display="1" data-tex="${esc(tex)}"></div></div>`;
export function renderMath(root) {
  for (const el of root.querySelectorAll('.tex')) {
    const tex = el.getAttribute('data-tex');
    if (globalThis.katex) globalThis.katex.render(tex, el, { displayMode: el.hasAttribute('data-display'), throwOnError: false, strict: 'ignore' });
    else el.textContent = tex;
  }
}

// ---- Plotly is 4.7 MB: load it only on pages that draw plots
let plotlyPromise = null;
export function loadPlotly() {
  if (globalThis.Plotly) return Promise.resolve(globalThis.Plotly);
  if (!plotlyPromise) plotlyPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = new URL('../vendor/plotly.min.js', import.meta.url).href;
    s.onload = () => resolve(globalThis.Plotly);
    s.onerror = () => { plotlyPromise = null; reject(new Error('Could not load the plotting library.')); };
    document.head.appendChild(s);
  });
  return plotlyPromise;
}
export const PLOT_CONFIG = { displayModeBar: false, responsive: true };
// Draw (or redraw) a plot; if the plotting library cannot load, say so in the plot area instead of breaking the page.
export async function plot(el, data, lay) {
  try { const P = await loadPlotly(); P.react(el, data, lay, PLOT_CONFIG); }
  catch (e) { el.innerHTML = '<p class="err">The plot could not be drawn: ' + esc(e.message || e) + '</p>'; }
}
export function layout(extra = {}) {
  return {
    paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
    font: { family: 'Figtree, system-ui, sans-serif', color: '#b3b3b3', size: 13 },
    margin: { l: 52, r: 16, t: 28, b: 46 },
    xaxis: { gridcolor: '#2a2a2a', zerolinecolor: '#3a3a3a', linecolor: '#3a3a3a', ...(extra.xaxis || {}) },
    yaxis: { gridcolor: '#2a2a2a', zerolinecolor: '#3a3a3a', linecolor: '#3a3a3a', ...(extra.yaxis || {}) },
    legend: { orientation: 'h', y: -0.25 }, showlegend: false,
    ...Object.fromEntries(Object.entries(extra).filter(([k]) => k !== 'xaxis' && k !== 'yaxis')),
  };
}

// ---- model palette (dissertation colours adapted to dark; ZIP-MF recoloured so green stays reserved for accents / hits)
export const MODEL = {
  PF: { label: 'PF', color: '#5b9dff' }, HPF: { label: 'HPF', color: '#ff8a3d' }, ZIPMF: { label: 'ZIP-MF', color: '#4dd0e1' },
  ZIPHPF: { label: 'ZIP-HPF', color: '#ff6b6b' }, ZIPHPF_Pooled: { label: 'ZIP-HPF Pooled', color: '#b388ff' },
  Popularity: { label: 'Popularity', color: '#9a9a9a' }, BIF: { label: 'BIF', color: '#d4d4d4' },
};
export const MODEL_KEYS = ['PF', 'HPF', 'ZIPMF', 'ZIPHPF', 'ZIPHPF_Pooled'];

// ---- numbers
export const fmt = (x, d = 3) => (Number.isFinite(x) ? x.toFixed(d) : 'n/a');
export const sigmoid = (x) => 1 / (1 + Math.exp(-x));
export function lgamma(x) {                                // Lanczos approximation, x > 0
  const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
  x -= 1; let a = c[0]; const t = x + g + 0.5;
  for (let i = 1; i < g + 2; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}
export const betaPdf = (x, a, b) => Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + (a - 1) * Math.log(x) + (b - 1) * Math.log(1 - x));
