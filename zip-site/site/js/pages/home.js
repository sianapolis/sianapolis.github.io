import { generate } from '../../engine/models.js';
import { $ } from '../ui.js';
import { C, CT, fill } from '../copy.js';

const U = 16, I = 48, CELL = 17;          // simulated listeners x tracks in the hero grid

function heroGrid(root) {
  const g = generate('ZIPHPF_Pooled', U, I, 6, 3, { atheta0: 0.2, abeta0: 0.2 });
  let played = 0, heard = 0, never = 0;
  for (let a = 0; a < g.Y.length; a++) { if (g.Y[a] > 0) played++; else if (g.Z[a]) heard++; else never++; }
  const n = g.Y.length, zeros = heard + never, zp = Math.round(zeros / n * 100), np = Math.round(never / zeros * 100);
  root.innerHTML = `
    <div class="prose">${C('home.grid.intro')}</div>
    <canvas width="${I * CELL}" height="${U * CELL}" role="img" aria-label="${fill(CT('home.grid.alt'), { u: U, i: I })}"></canvas>
    <div class="legend" aria-hidden="true"><span><i class="i-play"></i>played</span><span class="reveal-only"><i class="i-heard"></i>heard, not played</span><span class="reveal-only"><i class="i-never"></i>never encountered</span></div>
    <p class="readout" aria-live="polite"></p>
    <button class="btn" type="button" aria-pressed="false">${CT('home.grid.button.show')}</button>`;
  const cv = $(root, 'canvas'), ctx = cv.getContext('2d'), btn = $(root, 'button'), out = $(root, '.readout');
  let reveal = false;
  const css = (v, d) => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || d;
  function draw() {
    const lime = css('--lime', '#b8f23a');
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (let u = 0; u < U; u++) for (let i = 0; i < I; i++) {
      const a = u * I + i, x = i * CELL + 2, y = u * CELL + 2, s = CELL - 4;
      if (g.Y[a] > 0) { ctx.fillStyle = lime; ctx.fillRect(x, y, s, s); }
      else if (reveal && g.Z[a]) { ctx.strokeStyle = '#8b93c4'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, s - 2, s - 2); }
      else { ctx.fillStyle = '#1a1c30'; ctx.fillRect(x, y, s, s); }
    }
    for (const el of root.querySelectorAll('.reveal-only')) el.style.display = reveal ? '' : 'none';
  }
  const summary = () => { out.innerHTML = fill(CT(reveal ? 'home.grid.readout.reveal' : 'home.grid.readout.observed'), { zeros: zp, never: np }); };
  btn.addEventListener('click', () => { reveal = !reveal; btn.setAttribute('aria-pressed', String(reveal)); btn.innerHTML = CT(reveal ? 'home.grid.button.hide' : 'home.grid.button.show'); draw(); summary(); });
  cv.addEventListener('pointermove', (e) => {
    const r = cv.getBoundingClientRect(), i = Math.floor((e.clientX - r.left) / r.width * I), u = Math.floor((e.clientY - r.top) / r.height * U);
    if (i < 0 || i >= I || u < 0 || u >= U) return;
    const a = u * I + i, y = g.Y[a];
    const what = !g.Z[a] ? CT('home.grid.what.never') : y > 0 ? CT('home.grid.what.played') : CT('home.grid.what.heard');
    out.innerHTML = reveal ? fill(CT('home.grid.hover.reveal'), { u: u + 1, i: i + 1, y, what, p: (g.pi[a] * 100).toFixed(0) }) : fill(CT('home.grid.hover.observed'), { u: u + 1, i: i + 1, y });
  });
  cv.addEventListener('pointerleave', summary);
  draw(); summary();
}

const card = (n) => `<article class="card"><div class="stat">${CT(`home.found.${n}.stat`)}</div><h3>${CT(`home.found.${n}.title`)}</h3>${C(`home.found.${n}.body`)}<p class="caveat">${CT(`home.found.${n}.caveat`)}</p></article>`;
const plain = (pre, n) => `<div class="card"><h3>${CT(`${pre}.${n}.title`)}</h3>${C(`${pre}.${n}.body`)}</div>`;

function render(root) {
  root.innerHTML = `
  <div class="hero">
    <div>
      <h1>${CT('home.hero.title')}</h1>
      <div class="lede">${C('home.hero.lede')}</div>
      <p><a class="btn" href="#/simulation" style="text-decoration:none;display:inline-block">${CT('home.cta.sim')}</a> <a class="btn ghost" href="#/math" style="text-decoration:none;display:inline-block;margin-left:6px">${CT('home.cta.math')}</a></p>
    </div>
    <div class="hero-grid" id="hero-grid"></div>
  </div>

  <section>
    <h2>${CT('home.found.title')}</h2>
    <div class="prose">${C('home.found.intro')}</div>
    <div class="shelf">${[1, 2, 3].map(card).join('')}</div>
  </section>

  <section>
    <h2>${CT('home.how.title')}</h2>
    <div class="prose">${C('home.how.intro')}</div>
    <div class="grid3">${[1, 2, 3].map((n) => plain('home.how', n)).join('')}</div>
  </section>

  <section>
    <h2>${CT('home.limits.title')}</h2>
    <div class="prose">${C('home.limits.intro')}</div>
    <div class="grid2">${[1, 2].map((n) => plain('home.limits', n)).join('')}</div>
  </section>

  <section>
    <h2>${CT('home.prod.title')}</h2>
    <div class="prose">${C('home.prod.intro')}</div>
    <div class="card prose">${C('home.prod.body')}</div>
  </section>`;
  heroGrid($(root, '#hero-grid'));
}
export default { title: '', render };
