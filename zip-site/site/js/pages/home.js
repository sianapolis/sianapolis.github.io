import { generate } from '../../engine/models.js';
import { $, M } from '../ui.js';

const U = 16, I = 48, CELL = 17;          // simulated listeners x tracks in the hero grid

function heroGrid(root) {
  const g = generate('ZIPHPF_Pooled', U, I, 6, 3, { atheta0: 0.2, abeta0: 0.2 });
  let played = 0, heard = 0, never = 0;
  for (let a = 0; a < g.Y.length; a++) { if (g.Y[a] > 0) played++; else if (g.Z[a]) heard++; else never++; }
  const n = g.Y.length, zeros = heard + never;
  root.innerHTML = `
    <canvas width="${I * CELL}" height="${U * CELL}" role="img" aria-label="A grid of ${U} simulated listeners by ${I} tracks. Green cells are played tracks. Most cells are empty."></canvas>
    <div class="legend" aria-hidden="true"><span><i class="i-play"></i>played</span><span class="reveal-only"><i class="i-heard"></i>heard, not played</span><span class="reveal-only"><i class="i-never"></i>never encountered</span></div>
    <p class="readout" aria-live="polite"></p>
    <button class="btn" type="button" aria-pressed="false">Show what the data hides</button>`;
  const cv = $(root, 'canvas'), ctx = cv.getContext('2d'), btn = $(root, 'button'), out = $(root, '.readout');
  let reveal = false;
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  function draw() {
    const accent = css('--accent') || '#1ed760';
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (let u = 0; u < U; u++) for (let i = 0; i < I; i++) {
      const a = u * I + i, x = i * CELL + 2, y = u * CELL + 2, s = CELL - 4;
      if (g.Y[a] > 0) { ctx.fillStyle = accent; ctx.fillRect(x, y, s, s); }
      else if (reveal && g.Z[a]) { ctx.strokeStyle = '#6b7a8f'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, s - 2, s - 2); }
      else { ctx.fillStyle = '#1c1c1c'; ctx.fillRect(x, y, s, s); }
    }
    for (const el of root.querySelectorAll('.reveal-only')) el.style.display = reveal ? '' : 'none';
  }
  function summary() {
    out.textContent = reveal
      ? `Simulated, so the truth is known: ${(zeros / n * 100).toFixed(0)}% of cells are zero. ${(never / zeros * 100).toFixed(0)}% of those zeros are tracks the listener never encountered; the rest were heard and not played. Real data never shows this split.`
      : `${(zeros / n * 100).toFixed(0)}% of these simulated cells are zero. From the data alone, every zero looks the same.`;
  }
  btn.addEventListener('click', () => { reveal = !reveal; btn.setAttribute('aria-pressed', String(reveal)); btn.textContent = reveal ? 'Hide it again' : 'Show what the data hides'; draw(); summary(); });
  cv.addEventListener('pointermove', (e) => {
    const r = cv.getBoundingClientRect(), i = Math.floor((e.clientX - r.left) / r.width * I), u = Math.floor((e.clientY - r.top) / r.height * U);
    if (i < 0 || i >= I || u < 0 || u >= U) return;
    const a = u * I + i, y = g.Y[a];
    out.textContent = !reveal ? `Listener ${u + 1}, track ${i + 1}: ${y} plays.`
      : `Listener ${u + 1}, track ${i + 1}: ${y} plays. ${g.Z[a] ? (y > 0 ? 'Exposed and played.' : 'Exposed, but the Poisson process produced zero plays.') : 'Never exposed, so no play was possible.'} Exposure probability ${(g.pi[a] * 100).toFixed(0)}%.`;
  });
  cv.addEventListener('pointerleave', summary);
  draw(); summary();
}

function render(root) {
  root.innerHTML = `
  <div class="hero">
    <div>
      <h1>A zero in your listening history can mean two different things.</h1>
      <p class="lede">Catalogues are huge and listening time is not. The sparsest Last.fm listeners in this project play under 0.2% of the tracks they could have. Some zeros mean "heard it, not for me". Others mean "never came across it". This project models the difference and tests whether that makes recommendations better.</p>
      <p><a class="btn" href="#/simulation" style="text-decoration:none;display:inline-block">Try the live simulation</a> <a class="btn ghost" href="#/math" style="text-decoration:none;display:inline-block;margin-left:6px">Read the maths</a></p>
    </div>
    <div class="hero-grid" id="hero-grid"></div>
  </div>

  <section>
    <h2>What the dissertation found</h2>
    <p class="muted">Dissertation results: 250 sparse Last.fm users, 33,694 tracks, K = 50 latent factors unless stated. Single fit per model on real data.</p>
    <div class="shelf">
      <article class="card">
        <div class="stat">2.3 to 2.7<small>x</small></div>
        <h3>Better ranking from the exposure gate</h3>
        <p>ZIP-MF and ZIP-HPF (CAVI) improved NDCG@20 by 2.3x and 2.7x over PF and HPF. The best model, ZIP-HPF Pooled with Gibbs sampling, reached NDCG@20 0.051 and Recall@20 0.125.</p>
        <p class="caveat">The gain depends on the number of factors: at K = 10, picked by validation likelihood, Pooled (Gibbs) lost 7.9% of its NDCG@20.</p>
      </article>
      <article class="card">
        <div class="stat">4<small>x worse</small></div>
        <h3>Accuracy on exact play counts drops</h3>
        <p>ZIP-HPF Pooled (Gibbs) cut error on sampled zero cells 6.6x against PF (RMSE 0.005 vs 0.033) but its error on real plays was 4x higher (10.4 vs 2.6).</p>
        <p class="caveat">Zero-cell error flatters models that predict small values: a predictor that always says zero would score perfectly there.</p>
      </article>
      <article class="card">
        <div class="stat">9 to 12<small>x</small></div>
        <h3>Pooled exposure recovers the exposure probability</h3>
        <p>In simulation, giving each user and item its own exposure effect cut the error on the exposure probability 9.7x (CAVI) and 12x (Gibbs) against an independent prior per cell.</p>
        <p class="caveat">This holds when the data really are generated that way. On real data the split of a zero into exposure and taste cannot be tested.</p>
      </article>
    </div>
  </section>

  <section>
    <h2>How it works</h2>
    <div class="grid3">
      <div class="card"><h3>Count the plays</h3><p>Poisson matrix factorisation explains each listener-track count with a rate ${M('\\lambda_{ui}=\\sum_k\\theta_{uk}\\beta_{ik}')}: how strongly the listener's tastes match the track's attributes.</p></div>
      <div class="card"><h3>Gate the zeros</h3><p>A hidden switch ${M('Z_{ui}')} says whether the listener was exposed to the track. If not, the count is zero whatever their taste. If so, the count is Poisson.</p></div>
      <div class="card"><h3>Stay Bayesian</h3><p>Every quantity has a prior and a posterior. Two estimators are compared: fast variational inference (CAVI) and exact Gibbs sampling.</p></div>
    </div>
    <p style="margin-top:14px"><a href="#/math">The full derivations are on the Math page.</a></p>
  </section>

  <section>
    <h2>What this does not show</h2>
    <div class="grid2">
      <div class="card"><h3>Limits of the evidence</h3>
        <p>One dataset, and a deliberately sparse group of 250 listeners. Real-data rankings come from a single fit per model, so small differences are indicative.</p>
        <p>Exposure cannot be identified from play counts alone. The pooled model assumes exposure is a user effect plus a track effect; that is an assumption, not a finding.</p></div>
      <div class="card"><h3>Scale</h3>
        <p>The gate needs a value for every user-track cell, so each iteration costs time proportional to users x tracks. On 500 users and 78,532 tracks that is 5 to 10 seconds per Gibbs iteration for the zero-inflated models. <a href="#/simulation">Measured timings are on the Simulation page.</a></p></div>
    </div>
  </section>

  <section>
    <h2>From this to production</h2>
    <div class="card">
      <p>A streaming service logs impressions, so exposure is partly observed rather than hidden. That could ease the identification problem and suggests using logged impressions as priors or covariates for the exposure probability. Skips and listening time would add signals that raw play counts lack.</p>
      <p>Making the gate sparse (for example with negative sampling or stochastic variational inference) is the route to catalogue scale; it is proposed here, not built. Two comparisons are still missing: ExpoMF and zero-inflated Poisson regression. And offline ranking metrics are not online outcomes: only an A/B test shows whether listeners actually play more.</p>
    </div>
  </section>`;
  heroGrid($(root, '#hero-grid'));
}
export default { title: '', render };
