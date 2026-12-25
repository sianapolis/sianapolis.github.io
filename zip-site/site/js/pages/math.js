import { $, M, D, renderMath, plot, layout, MODEL, betaPdf, sigmoid } from '../ui.js';
const T = String.raw;

// ------------------------------------------------------------------ model content (equations follow the dissertation, Section 3)
const PF_AUG = `<p>Counts are split into latent per-factor counts, which makes every update conjugate:</p>
  ${D(T`y_{ui}=\sum_{k}y_{uik},\quad y_{uik}\sim\mathrm{Poisson}(\theta_{uk}\beta_{ik}),\quad (y_{ui1},\dots,y_{uiK})\mid y_{ui}\sim\mathrm{Multinomial}\big(y_{ui};\rho_{ui1},\dots,\rho_{uiK}\big),\quad \rho_{uik}=\frac{\theta_{uk}\beta_{ik}}{\sum_{k'}\theta_{uk'}\beta_{ik'}}`)}`;
const MODELS = {
  PF: {
    name: 'PF: Poisson matrix factorisation',
    blurb: 'The baseline. Every zero is treated as a Poisson zero, so sparsity is effectively ignored.',
    gen: D(T`y_{ui}\sim\mathrm{Poisson}(\lambda_{ui}),\quad \lambda_{ui}=\sum_{k=1}^{K}\theta_{uk}\beta_{ik},\quad \theta_{uk}\sim\mathrm{Gamma}(a_\theta,b_\theta),\quad \beta_{ik}\sim\mathrm{Gamma}(a_\beta,b_\beta)`),
    aug: PF_AUG,
    cavi: D(T`q(\theta_{uk})=\mathrm{Gamma}\Big(a_\theta+\sum_i\mathbb{E}[y_{uik}],\; b_\theta+\sum_i\mathbb{E}[\beta_{ik}]\Big),\qquad \mathbb{E}[y_{uik}]\approx y_{ui}\frac{\mathbb{E}[\theta_{uk}]\mathbb{E}[\beta_{ik}]}{\sum_{k'}\mathbb{E}[\theta_{uk'}]\mathbb{E}[\beta_{ik'}]}`) + `<p>The update for ${M('\\beta_{ik}')} is symmetric. Iterate until the ELBO stops improving.</p>`,
    gibbs: D(T`\theta_{uk}\mid\cdot\sim\mathrm{Gamma}\Big(a_\theta+\sum_i y_{uik},\; b_\theta+\sum_i\beta_{ik}\Big),\qquad \beta_{ik}\mid\cdot\sim\mathrm{Gamma}\Big(a_\beta+\sum_u y_{uik},\; b_\beta+\sum_u\theta_{uk}\Big)`),
    predict: D(T`\mathbb{E}[y^*_{ui}]=\sum_k\mathbb{E}[\theta_{uk}]\,\mathbb{E}[\beta_{ik}]`),
  },
  HPF: {
    name: 'HPF: hierarchical Poisson factorisation',
    blurb: 'PF with a per-user activity level and a per-track popularity level, so heavy listeners and hits are handled separately.',
    gen: D(T`\theta_{uk}\sim\mathrm{Gamma}(a_\theta,r_u),\; r_u\sim\mathrm{Gamma}\big(a'_\theta,\tfrac{a'_\theta}{b'_\theta}\big),\qquad \beta_{ik}\sim\mathrm{Gamma}(a_\beta,v_i),\; v_i\sim\mathrm{Gamma}\big(a'_\beta,\tfrac{a'_\beta}{b'_\beta}\big)`) + `<p>The likelihood is as in PF. A large ${M('r_u')} shrinks all of listener ${M('u')}'s weights; it is the model's measure of how little that listener plays overall.</p>`,
    aug: PF_AUG,
    cavi: D(T`q(\theta_{uk})=\mathrm{Gamma}\Big(a_\theta+\sum_i\mathbb{E}[y_{uik}],\; \sum_i\mathbb{E}[\beta_{ik}]+\mathbb{E}[r_u]\Big),\qquad q(r_u)=\mathrm{Gamma}\Big(Ka_\theta+a'_\theta,\; \sum_k\mathbb{E}[\theta_{uk}]+\tfrac{a'_\theta}{b'_\theta}\Big)`),
    gibbs: D(T`\theta_{uk}\mid\cdot\sim\mathrm{Gamma}\Big(a_\theta+\sum_i y_{uik},\; \sum_i\beta_{ik}+r_u\Big),\qquad r_u\mid\cdot\sim\mathrm{Gamma}\Big(Ka_\theta+a'_\theta,\; \sum_k\theta_{uk}+\tfrac{a'_\theta}{b'_\theta}\Big)`),
    predict: D(T`\mathbb{E}[y^*_{ui}]=\sum_k\mathbb{E}[\theta_{uk}]\,\mathbb{E}[\beta_{ik}]`),
  },
  ZIPMF: {
    name: 'ZIP-MF: zero-inflated Poisson factorisation',
    blurb: 'Adds the exposure gate. Each cell gets its own exposure probability with a Beta prior. This is the model whose exposure estimate cannot learn (see the widget below).',
    gen: D(T`Z_{ui}\mid\pi_{ui}\sim\mathrm{Bernoulli}(\pi_{ui}),\quad \pi_{ui}\sim\mathrm{Beta}(a_\pi,b_\pi),\qquad y_{ui}\mid Z_{ui}\sim\begin{cases}\delta_0 & Z_{ui}=0\\ \mathrm{Poisson}(\lambda_{ui}) & Z_{ui}=1\end{cases}`) + `<p>${M('Z_{ui}=1')} means the listener was exposed and the Poisson process is active. A positive count forces ${M('Z_{ui}=1')}; a zero could be either.</p>`,
    aug: PF_AUG + `<p>Latent counts are only split for exposed cells (${M('Z_{ui}=1')}).</p>`,
    cavi: D(T`\phi_{ui}=\mathbb{E}[Z_{ui}]=\begin{cases}1 & y_{ui}>0\\[2pt] \sigma\Big(\psi(a_{\pi,ui})-\psi(b_{\pi,ui})-\sum_k\mathbb{E}[\theta_{uk}]\mathbb{E}[\beta_{ik}]\Big) & y_{ui}=0\end{cases}`)
      + D(T`q(\pi_{ui})=\mathrm{Beta}\big(a_\pi+\phi_{ui},\; b_\pi+1-\phi_{ui}\big),\qquad q(\theta_{uk})=\mathrm{Gamma}\Big(a_\theta+\sum_i\phi_{ui}\mathbb{E}[y_{uik}],\; b_\theta+\sum_i\phi_{ui}\mathbb{E}[\beta_{ik}]\Big)`)
      + `<p>${M('\\psi')} is the digamma function and ${M('\\sigma')} the logistic sigmoid.</p>`,
    gibbs: D(T`P(Z_{ui}=1\mid y_{ui}=0,\cdot)=\sigma\big(\operatorname{logit}\pi_{ui}-\lambda_{ui}\big),\qquad \pi_{ui}\mid Z_{ui}\sim\mathrm{Beta}(a_\pi+Z_{ui},\,b_\pi+1-Z_{ui})`)
      + D(T`\theta_{uk}\mid\cdot\sim\mathrm{Gamma}\Big(a_\theta+\sum_i Z_{ui}\,y_{uik},\; b_\theta+\sum_i Z_{ui}\beta_{ik}\Big)`),
    predict: D(T`\mathbb{E}[y^*_{ui}]\approx\phi_{ui}\,\lambda_{ui}`) + `<p>The dissertation ranks tracks by ${M('\\phi_{ui}\\lambda_{ui}')}. Because ${M('\\phi_{ui}')} falls as ${M('\\lambda_{ui}')} rises, this score is not monotone in the rate (see the gate widget). An alternative score, ${M('\\pi_{ui}\\lambda_{ui}')}, is monotone.</p>`,
  },
  ZIPHPF: {
    name: 'ZIP-HPF: zero-inflated hierarchical factorisation',
    blurb: 'ZIP-MF with the hierarchical activity and popularity levels of HPF. The exposure part is unchanged, so it still cannot learn.',
    gen: D(T`Z_{ui}\sim\mathrm{Bernoulli}(\pi_{ui}),\;\pi_{ui}\sim\mathrm{Beta}(a_\pi,b_\pi),\qquad \theta_{uk}\sim\mathrm{Gamma}(a_\theta,r_u),\;\beta_{ik}\sim\mathrm{Gamma}(a_\beta,v_i)`) + `<p>${M('r_u')} and ${M('v_i')} have the HPF priors.</p>`,
    aug: PF_AUG + `<p>As in ZIP-MF, only exposed cells are split.</p>`,
    cavi: D(T`q(\theta_{uk})=\mathrm{Gamma}\Big(a_\theta+\sum_i\phi_{ui}\mathbb{E}[y_{uik}],\; \sum_i\phi_{ui}\mathbb{E}[\beta_{ik}]+\mathbb{E}[r_u]\Big)`) + `<p>${M('\\phi_{ui}')} and ${M('q(\\pi_{ui})')} are as in ZIP-MF; ${M('q(r_u)')} and ${M('q(v_i)')} as in HPF. Only the rate and shape of ${M('\\theta')} and ${M('\\beta')} combine the two extensions.</p>`,
    gibbs: D(T`\theta_{uk}\mid\cdot\sim\mathrm{Gamma}\Big(a_\theta+\sum_i Z_{ui}y_{uik},\; r_u+\sum_i Z_{ui}\beta_{ik}\Big)`) + `<p>${M('Z_{ui}')} and ${M('\\pi_{ui}')} are drawn as in ZIP-MF, ${M('r_u')} and ${M('v_i')} as in HPF.</p>`,
    predict: D(T`\mathbb{E}[y^*_{ui}]\approx\phi_{ui}\sum_k\mathbb{E}[\theta_{uk}]\mathbb{E}[\beta_{ik}]`),
  },
  ZIPHPF_Pooled: {
    name: 'ZIP-HPF Pooled: pooled exposure',
    blurb: 'The proposed model. Exposure is a user effect plus a track effect, so every cell borrows strength from the whole matrix.',
    gen: D(T`c_u\sim\mathcal N(0,\sigma_c^2),\quad d_i\sim\mathcal N(0,\sigma_d^2),\quad \eta_{ui}=c_u+d_i,\quad \pi_{ui}=\sigma(\eta_{ui})`)
      + `<p>${M('c_u')} is how readily listener ${M('u')} meets tracks; ${M('d_i')} how readily track ${M('i')} is met. That is ${M('n+m')} exposure parameters instead of ${M('n\\times m')}, the same additive idea as bias terms in matrix factorisation. The rest is as in ZIP-HPF.</p>`,
    aug: `<p>The sigmoid breaks Beta-Bernoulli conjugacy. The Pólya-Gamma identity restores it: for ${M('\\kappa=a-b/2')},</p>`
      + D(T`\frac{(e^{\eta})^{a}}{(1+e^{\eta})^{b}}=2^{-b}e^{\kappa\eta}\;\mathbb{E}_{\omega\sim\mathrm{PG}(b,0)}\!\big[e^{-\omega\eta^2/2}\big]`)
      + `<p>Given ${M('\\omega_{ui}')}, the exposure model is Gaussian in ${M('c_u')} and ${M('d_i')}, so both have closed-form updates. Here ${M('a=Z_{ui}')}, ${M('b=1')}, ${M('\\kappa_{ui}=Z_{ui}-\\tfrac12')}.</p>` + PF_AUG,
    cavi: D(T`q(\omega_{ui})=\mathrm{PG}(1,\xi_{ui}),\;\; \xi_{ui}=\sqrt{\mathbb{E}[\eta_{ui}^2]},\;\; \bar\omega_{ui}=\frac{\tanh(\xi_{ui}/2)}{2\xi_{ui}}`)
      + D(T`q(c_u)=\mathcal N\big(\mu^c_u,(\tau^c_u)^{-1}\big),\;\; \tau^c_u=\sum_i\bar\omega_{ui}+\sigma_c^{-2},\;\; \mu^c_u=\frac{1}{\tau^c_u}\sum_i\Big[(\phi_{ui}-\tfrac12)-\bar\omega_{ui}\mu^d_i\Big]`)
      + `<p>${M('d_i')} is symmetric, and ${M('\\phi_{ui}=\\sigma(\\mu^c_u+\\mu^d_i-\\lambda_{ui})')} when ${M('y_{ui}=0')}. This is equivalent to the Jaakkola-Jordan variational bound.</p>`,
    gibbs: D(T`\omega_{ui}\mid\cdot\sim\mathrm{PG}(1,c_u+d_i),\qquad c_u\mid\cdot\sim\mathcal N\Big(\tfrac{1}{\tau^c_u}\sum_i(\kappa_{ui}-\omega_{ui}d_i),\,(\tau^c_u)^{-1}\Big),\quad \tau^c_u=\sum_i\omega_{ui}+\sigma_c^{-2}`)
      + `<p>${M('d_i')} is symmetric. ${M('Z_{ui}')}, ${M('\\theta')}, ${M('\\beta')}, ${M('r_u')}, ${M('v_i')} are drawn as in ZIP-HPF.</p>`,
    predict: D(T`\mathbb{E}[y^*_{ui}]\approx\phi_{ui}\lambda_{ui},\quad \phi_{ui}=\sigma(c_u+d_i-\lambda_{ui})\ \text{ if }y_{ui}=0`),
  },
};

function modelPanel(key) {
  const m = MODELS[key];
  return `<p class="muted">${m.blurb}</p>
    <h3>Assumptions</h3>${m.gen}
    <h3>Making the updates tractable</h3>${m.aug}
    <div class="mathgrid two"><div><h3>CAVI updates</h3>${m.cavi}</div><div><h3>Gibbs full conditionals</h3>${m.gibbs}</div></div>
    <h3>Prediction</h3>${m.predict}`;
}

// ------------------------------------------------------------------ widget 2a: Beta collapse
function betaWidget(root) {
  root.innerHTML = `
  <div class="grid2">
    <div>
      <label class="field">Prior a<sub>π</sub> <span class="val" id="va">2</span><input type="range" id="a" min="1" max="10" step="0.5" value="2"></label>
      <label class="field">Prior b<sub>π</sub> <span class="val" id="vb">3</span><input type="range" id="b" min="1" max="10" step="0.5" value="3"></label>
      <label class="field">Belief the cell is exposed, φ<sub>ui</sub> <span class="val" id="vp">0.00</span><input type="range" id="p" min="0" max="1" step="0.01" value="0"></label>
      <dl class="kv" id="beta-read"></dl>
      <p class="note"><strong>Why this matters.</strong> Each cell's exposure probability sees one Bernoulli draw. Its posterior mean can only move inside a band of width ${M('1/(a_\\pi+b_\\pi+1)')} around the prior, however large the matrix is. Pooling the exposure over users and tracks removes the limit.</p>
    </div>
    <div class="plot tall" id="beta-plot" role="img" aria-label="Prior and posterior density of one exposure probability, with the reachable band shaded"></div>
  </div>`;
  const get = (id) => parseFloat($(root, '#' + id).value);
  async function draw() {
    const a = get('a'), b = get('b'), p = get('p');
    $(root, '#va').textContent = a.toFixed(1); $(root, '#vb').textContent = b.toFixed(1); $(root, '#vp').textContent = p.toFixed(2);
    const lo = a / (a + b + 1), hi = (a + 1) / (a + b + 1), post = (a + p) / (a + b + 1);
    $(root, '#beta-read').innerHTML = `<dt>Prior mean</dt><dd>${(a / (a + b)).toFixed(3)}</dd><dt>Posterior mean now</dt><dd>${post.toFixed(3)}</dd><dt>Reachable range</dt><dd>${lo.toFixed(3)} to ${hi.toFixed(3)}</dd><dt>Width</dt><dd>${(1 / (a + b + 1)).toFixed(3)}</dd>`;
    const xs = Array.from({ length: 399 }, (_, i) => 0.0025 + i * 0.0025);
    await plot($(root, '#beta-plot'), [
      { x: xs, y: xs.map((x) => betaPdf(x, a, b)), name: 'prior', mode: 'lines', line: { color: '#9a9a9a', width: 2 } },
      { x: xs, y: xs.map((x) => betaPdf(x, a + p, b + 1 - p)), name: 'posterior', mode: 'lines', line: { color: '#1ed760', width: 3 } },
    ], layout({ showlegend: true, xaxis: { title: 'exposure probability', range: [0, 1] }, yaxis: { title: 'density' },
      shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: lo, x1: hi, y0: 0, y1: 1, fillcolor: 'rgba(179,136,255,.18)', line: { width: 0 } }],
      annotations: [{ x: (lo + hi) / 2, y: 1, yref: 'paper', text: 'posterior mean stays here', showarrow: false, font: { color: '#b388ff', size: 12 }, yanchor: 'bottom' }] }));
  }
  for (const id of ['a', 'b', 'p']) $(root, '#' + id).addEventListener('input', draw);
  return draw();
}

// ------------------------------------------------------------------ widget 2b: the gate
function gateWidget(root) {
  root.innerHTML = `
  <div class="grid2">
    <div>
      <label class="field">Poisson rate λ<sub>ui</sub> <span class="val" id="vl">1.5</span><input type="range" id="l" min="0" max="10" step="0.1" value="1.5"></label>
      <label class="field">Exposure probability π<sub>ui</sub> <span class="val" id="vq">0.50</span><input type="range" id="q" min="0.02" max="0.98" step="0.01" value="0.5"></label>
      <p style="margin-bottom:6px">Probability of seeing zero plays, split by cause:</p>
      <div id="zbar" style="display:flex;height:22px;border-radius:99px;overflow:hidden;background:#2d2d2d" role="img" aria-label="Share of zero-play probability from not being exposed versus from a Poisson zero"></div>
      <dl class="kv" id="gate-read"></dl>
      <p class="note"><strong>Reading the plot.</strong> The rule ${M('\\pi\\lambda')} rises with the rate. The rule ${M('\\phi\\lambda')}, used for the dissertation's rankings, rises and then falls: a very high predicted rate on an item the listener never played is read as evidence they were not exposed.</p>
    </div>
    <div class="plot tall" id="gate-plot" role="img" aria-label="Two ranking scores as a function of the Poisson rate"></div>
  </div>`;
  const get = (id) => parseFloat($(root, '#' + id).value);
  async function draw() {
    const lam = get('l'), pi = get('q');
    $(root, '#vl').textContent = lam.toFixed(1); $(root, '#vq').textContent = pi.toFixed(2);
    const exZero = 1 - pi, poZero = pi * Math.exp(-lam), p0 = exZero + poZero, phi = poZero / p0;
    $(root, '#zbar').innerHTML = `<span style="width:${exZero / p0 * 100}%;background:#6b7a8f"></span><span style="flex:1;background:#b388ff"></span>`;
    const logit = Math.log(pi / (1 - pi));
    const xs = Array.from({ length: 201 }, (_, i) => i * 0.05);
    const gated = xs.map((x) => x * sigmoid(logit - x)), expd = xs.map((x) => x * pi);
    let best = 0; for (let i = 1; i < xs.length; i++) if (gated[i] > gated[best]) best = i;
    $(root, '#gate-read').innerHTML = `<dt>P(zero plays)</dt><dd>${p0.toFixed(3)}</dd><dt>from not exposed</dt><dd>${(exZero / p0 * 100).toFixed(1)}%</dd><dt>from Poisson zero</dt><dd>${(poZero / p0 * 100).toFixed(1)}%</dd><dt>φ = P(exposed | zero)</dt><dd>${phi.toFixed(3)}</dd><dt>φλ peaks at λ =</dt><dd>${xs[best].toFixed(2)}</dd>`;
    await plot($(root, '#gate-plot'), [
      { x: xs, y: expd, name: 'πλ (monotone)', mode: 'lines', line: { color: MODEL.ZIPMF.color, width: 2 } },
      { x: xs, y: gated, name: 'φλ (gated posterior)', mode: 'lines', line: { color: MODEL.ZIPHPF_Pooled.color, width: 3 } },
      { x: [lam, lam], y: [lam * pi, lam * phi], name: 'current λ', mode: 'markers', marker: { size: 10, color: ['#1ed760', '#1ed760'], line: { color: '#000', width: 1 } } },
    ], layout({ showlegend: true, xaxis: { title: 'predicted rate λ' }, yaxis: { title: 'ranking score' } }));
  }
  for (const id of ['l', 'q']) $(root, '#' + id).addEventListener('input', draw);
  return draw();
}

// ------------------------------------------------------------------ page
async function render(root) {
  root.innerHTML = `
  <section>
    <h1 style="font-size:clamp(2rem,5vw,3.4rem)">The maths behind the model</h1>
    <p class="lede muted">Five models, built up one idea at a time. The code is public; the dissertation itself is not hosted here.</p>
    <p><a href="https://github.com/sianapolis/zero-inflation-poisson-matrix-factorisation">Dissertation code</a> and <a href="https://github.com/sianapolis/zip-library">the scalable library</a> are on GitHub.</p>
  </section>

  <section>
    <h2>Latent variables and Bayesian updating</h2>
    <div class="grid2">
      <div class="card"><h3>Hidden causes</h3>
        <p>Streaming logs tell us how many times someone played a track, not why. A latent variable model invents hidden quantities that would explain the counts and infers them from the data: here a taste vector ${M('\\theta_u')} for each listener, an attribute vector ${M('\\beta_i')} for each track, and an exposure switch ${M('Z_{ui}')} for each pair.</p></div>
      <div class="card"><h3>Priors, likelihood, posterior</h3>
        ${D(T`p(\theta\mid y)\;\propto\;p(y\mid\theta)\,p(\theta)`)}
        <p>A prior says what is plausible before seeing data; the posterior is the updated belief. It is rarely available in closed form for models this size, so two approximations are compared: <strong>Gibbs sampling</strong> draws each unknown from its conditional distribution in turn and is exact in the limit; <strong>CAVI</strong> fits a factorised approximation by maximising the evidence lower bound, which is fast but tends to understate uncertainty.</p>
        ${D(T`\mathrm{ELBO}(q)=\mathbb{E}_q[\log p(y,\theta)]-\mathbb{E}_q[\log q(\theta)]`)}</div>
    </div>
  </section>

  <section>
    <h2>The five models</h2>
    <label class="field" for="model-select">Choose a model</label>
    <select id="model-select" style="min-width:min(100%,420px)">${Object.entries(MODELS).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('')}</select>
    <div id="model-panel" style="margin-top:12px"></div>
  </section>

  <section>
    <h2>Why independent exposure priors cannot learn</h2>
    <div class="card" id="beta-widget"></div>
  </section>

  <section>
    <h2>How the gate changes a prediction</h2>
    <div class="card" id="gate-widget"></div>
  </section>`;
  const panel = $(root, '#model-panel'), sel = $(root, '#model-select');
  const show = () => { panel.innerHTML = modelPanel(sel.value); renderMath(panel); };
  sel.addEventListener('change', show);
  show();
  await Promise.all([betaWidget($(root, '#beta-widget')), gateWidget($(root, '#gate-widget'))]);
}
export default { title: 'Math', render };
