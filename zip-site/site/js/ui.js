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
const NUMFONT = 'KaTeX_Main, "Latin Modern Math", "Times New Roman", serif', WORDFONT = 'Figtree, system-ui, sans-serif';
// Plot text policy: tick numbers use the KaTeX font; axis titles are plain words. Anything with a maths symbol goes in an HTML
// caption above the plot (typeset by KaTeX), never inside Plotly.  opts.cat: the x axis shows words (e.g. model names).
export function layout(extra = {}, opts = {}) {
  const axis = (a = {}, words) => {
    const { title, ...rest } = a;
    return { gridcolor: COLOR.grid, zerolinecolor: '#343a66', linecolor: '#343a66', tickfont: { family: words ? WORDFONT : NUMFONT, size: 14, color: COLOR.text }, ...rest,
      ...(title ? { title: { text: typeof title === 'string' ? title : title.text, font: { family: WORDFONT, size: 13, color: COLOR.text } } } : {}) };
  };
  const { xaxis, yaxis, ...rest } = extra;
  return {
    paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)', font: { family: WORDFONT, color: COLOR.text, size: 13 },
    margin: { l: 58, r: 16, t: 14, b: 50 }, legend: { orientation: 'h', y: -0.28, font: { family: WORDFONT, color: COLOR.text } }, showlegend: false,
    xaxis: { ...axis(xaxis, opts.cat), ...(opts.cat ? { tickangle: 0 } : {}) }, yaxis: axis(yaxis, false), ...rest,
  };
}

// ---- model palette (dissertation colours adapted to dark; ZIP-MF recoloured so green stays reserved for accents / hits)
export const COLOR = { lime: '#b8f23a', violet: '#9885ff', grey: '#8b93c4', text: '#a8accb', grid: '#262a47' };
export const MODEL = {
  PF: { label: 'PF', color: '#5fb0ff', full: 'Poisson Matrix Factorisation' }, HPF: { label: 'HPF', color: '#ff9a4d', full: 'Hierarchical Poisson Matrix Factorisation' },
  ZIPMF: { label: 'ZIP-MF', color: '#4fd9c8', full: 'Zero-Inflated Poisson Matrix Factorisation' }, ZIPHPF: { label: 'ZIP-HPF', color: '#ff6f91', full: 'Zero-Inflated Hierarchical Poisson Matrix Factorisation' },
  ZIPHPF_Pooled: { label: 'ZIP-HPF Pooled', color: '#9885ff', full: 'Zero-Inflated Hierarchical Poisson Matrix Factorisation with Pooled Exposure' },
  Popularity: { label: 'Popularity', color: '#9a9fbe' }, BIF: { label: 'BIF', color: '#d9dcf2' },
};
export const MODEL_KEYS = ['PF', 'HPF', 'ZIPMF', 'ZIPHPF', 'ZIPHPF_Pooled'];
export const tickName = (k) => MODEL[k].label.replace(' Pooled', '<br>Pooled');   // two-line axis label so long names never get clipped

// ---- numbers
export const fmt = (x, d = 3) => (Number.isFinite(x) ? x.toFixed(d) : 'n/a');
// Numbers and symbols in tables, widgets and readouts are typeset by KaTeX like the rest of the maths.
export const num = (x, d = 3) => M(Number.isFinite(x) ? Number(x).toFixed(d) : '\\text{n/a}');
export const pm = (m, s, d = 3) => (m === null || m === undefined ? M('\\text{n/a}') : M(`${Number(m).toFixed(d)} \\pm ${Number(s).toFixed(d)}`));
export function setTex(el, tex) { if (globalThis.katex) globalThis.katex.render(tex, el, { throwOnError: false, strict: 'ignore' }); else el.textContent = tex; }
// A plot with an HTML caption (KaTeX) above it and an optional key below it.
export const pframe = (id, captionTex, cls = '', key = '') => `<figure class="pframe"><figcaption>${captionTex}</figcaption><div class="plot ${cls}" id="${id}" role="img" aria-label="Plot"></div>${key ? `<div class="key">${key}</div>` : ''}</figure>`;
export const sigmoid = (x) => 1 / (1 + Math.exp(-x));
export function lgamma(x) {                                // Lanczos approximation, x > 0
  const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lgamma(1 - x);
  x -= 1; let a = c[0]; const t = x + g + 0.5;
  for (let i = 1; i < g + 2; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}
export const betaPdf = (x, a, b) => Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + (a - 1) * Math.log(x) + (b - 1) * Math.log(1 - x));
