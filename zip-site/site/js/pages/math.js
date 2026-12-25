import { $, M, renderMath, plot, layout, MODEL, COLOR, betaPdf, sigmoid, setTex, pframe } from '../ui.js';
import { C, CT, row } from '../copy.js';

// copy keys use short names; MODEL keys are the longer ones used elsewhere
const KEYS = [['PF', 'pf'], ['HPF', 'hpf'], ['ZIPMF', 'zipmf'], ['ZIPHPF', 'ziphpf'], ['ZIPHPF_Pooled', 'pooled']];
const optionLabel = (m) => `${MODEL[m].full} (${MODEL[m].label})`;

function modelPanel(short) {
  const part = (head, key) => `<h3 class="rowhead">${CT('math.head.' + head)}</h3>${row(`math.${short}.${key}`)}`;
  return `<div class="prose">${C(`math.${short}.blurb`)}</div>
    ${part('assume', 'assume')}${part('trick', 'trick')}${part('cavi', 'cavi')}${part('gibbs', 'gibbs')}${part('predict', 'predict')}`;
}

const sliders = (defs) => defs.map(([id, label, min, max, step, value]) => `<label class="field">${label} <span class="val" id="v-${id}"></span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`).join('');
const guide = (how, look) => `<div class="guide"><h3>${CT('math.guide.how')}</h3>${C(how)}<h3>${CT('math.guide.look')}</h3>${C(look)}</div>`;

// ------------------------------------------------------------------ demonstration 1: separate exposure guesses cannot learn
function betaWidget(root) {
  root.innerHTML = `<div class="demo">${guide('math.beta.how', 'math.beta.look')}
    <div>
      ${sliders([['a', `Starting belief, first number ${M('a_\\pi')}`, 1, 10, 0.5, 2], ['b', `Starting belief, second number ${M('b_\\pi')}`, 1, 10, 0.5, 3], ['p', `Belief that this pair was exposed, ${M('\\phi_{ui}')}`, 0, 1, 0.01, 0]])}
      ${pframe('beta-plot', CT('math.beta.caption'), 'tall', `<span><i style="background:${COLOR.grey}"></i>${CT('math.beta.key.prior')}</span><span><i style="background:${COLOR.lime}"></i>${CT('math.beta.key.post')}</span><span><i class="blk" style="background:rgba(152,133,255,.4)"></i>${CT('math.beta.key.band')}</span>`)}
      <dl class="kv" id="beta-read"></dl>
    </div></div>`;
  const get = (id) => parseFloat($(root, '#' + id).value);
  const rows = [['Average belief before the data', 'r-prior'], ['Average belief after the data', 'r-post'], ['Lowest it can reach', 'r-lo'], ['Highest it can reach', 'r-hi'], ['Width of that band', 'r-w']];
  $(root, '#beta-read').innerHTML = rows.map(([l, id]) => `<dt>${l}</dt><dd><span id="${id}"></span></dd>`).join('');
  async function draw() {
    const a = get('a'), b = get('b'), p = get('p');
    setTex($(root, '#v-a'), a.toFixed(1)); setTex($(root, '#v-b'), b.toFixed(1)); setTex($(root, '#v-p'), p.toFixed(2));
    const lo = a / (a + b + 1), hi = (a + 1) / (a + b + 1), post = (a + p) / (a + b + 1);
    setTex($(root, '#r-prior'), (a / (a + b)).toFixed(3)); setTex($(root, '#r-post'), post.toFixed(3));
    setTex($(root, '#r-lo'), lo.toFixed(3)); setTex($(root, '#r-hi'), hi.toFixed(3)); setTex($(root, '#r-w'), (1 / (a + b + 1)).toFixed(3));
    const xs = Array.from({ length: 399 }, (_, i) => 0.0025 + i * 0.0025);
    await plot($(root, '#beta-plot'), [
      { x: xs, y: xs.map((x) => betaPdf(x, a, b)), name: 'before', mode: 'lines', line: { color: COLOR.grey, width: 2 }, hoverinfo: 'skip' },
      { x: xs, y: xs.map((x) => betaPdf(x, a + p, b + 1 - p)), name: 'after', mode: 'lines', line: { color: COLOR.lime, width: 3 }, hoverinfo: 'skip' },
    ], layout({ xaxis: { title: 'exposure probability', range: [0, 1] }, yaxis: { title: 'how plausible' },
      shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: lo, x1: hi, y0: 0, y1: 1, fillcolor: 'rgba(152,133,255,.22)', line: { width: 0 } }] }));
  }
  for (const id of ['a', 'b', 'p']) $(root, '#' + id).addEventListener('input', draw);
  return draw();
}

// ------------------------------------------------------------------ demonstration 2: the gate
function gateWidget(root) {
  root.innerHTML = `<div class="demo">${guide('math.gate.how', 'math.gate.look')}
    <div>
      ${sliders([['l', `Predicted rate ${M('\\lambda')}`, 0, 10, 0.1, 1.5], ['q', `Prior probability of exposure ${M('\\pi')}`, 0.02, 0.98, 0.01, 0.5]])}
      <p style="margin:14px 0 6px;font-weight:700">${CT('math.gate.bar.title')}</p>
      <div id="zbar" style="display:flex;height:24px;border-radius:99px;overflow:hidden;background:#262a47" role="img" aria-label="Share of the zero-play probability that comes from not being exposed (grey) and from a Poisson zero (violet)"></div>
      <div class="key"><span><i class="blk" style="background:${COLOR.grey}"></i>${CT('math.gate.bar.grey')}</span><span><i class="blk" style="background:${COLOR.violet}"></i>${CT('math.gate.bar.violet')}</span></div>
      <dl class="kv" id="gate-read" style="margin-top:14px"></dl>
      ${pframe('gate-plot', CT('math.gate.caption'), 'tall', `<span><i style="background:${MODEL.ZIPMF.color}"></i>${CT('math.gate.key.expected')}</span><span><i style="background:${COLOR.violet}"></i>${CT('math.gate.key.gated')}</span>`)}
    </div></div>`;
  const get = (id) => parseFloat($(root, '#' + id).value);
  const rows = [['Chance of seeing zero plays', 'g-p0'], ['of which: never exposed', 'g-ex'], ['of which: exposed, no plays', 'g-po'], [`Chance of exposure given a zero, ${M('\\phi')}`, 'g-phi'], [`The rate where ${M('\\phi\\lambda')} is highest`, 'g-peak']];
  $(root, '#gate-read').innerHTML = rows.map(([l, id]) => `<dt>${l}</dt><dd><span id="${id}"></span></dd>`).join('');
  renderMath($(root, '#gate-read'));
  async function draw() {
    const lam = get('l'), pi = get('q');
    setTex($(root, '#v-l'), lam.toFixed(1)); setTex($(root, '#v-q'), pi.toFixed(2));
    const exZero = 1 - pi, poZero = pi * Math.exp(-lam), p0 = exZero + poZero, phi = poZero / p0;
    $(root, '#zbar').innerHTML = `<span style="width:${exZero / p0 * 100}%;background:${COLOR.grey}"></span><span style="flex:1;background:${COLOR.violet}"></span>`;
    const logit = Math.log(pi / (1 - pi)), xs = Array.from({ length: 201 }, (_, i) => i * 0.05);
    const gated = xs.map((x) => x * sigmoid(logit - x)), expd = xs.map((x) => x * pi);
    let best = 0; for (let i = 1; i < xs.length; i++) if (gated[i] > gated[best]) best = i;
    setTex($(root, '#g-p0'), p0.toFixed(3)); setTex($(root, '#g-ex'), `${(exZero / p0 * 100).toFixed(1)}\\%`); setTex($(root, '#g-po'), `${(poZero / p0 * 100).toFixed(1)}\\%`);
    setTex($(root, '#g-phi'), phi.toFixed(3)); setTex($(root, '#g-peak'), xs[best].toFixed(2));
    await plot($(root, '#gate-plot'), [
      { x: xs, y: expd, name: 'rate times prior exposure', mode: 'lines', line: { color: MODEL.ZIPMF.color, width: 2 }, hoverinfo: 'skip' },
      { x: xs, y: gated, name: 'rate times exposure given zero', mode: 'lines', line: { color: COLOR.violet, width: 3 }, hoverinfo: 'skip' },
      { x: [lam, lam], y: [lam * pi, lam * phi], mode: 'markers', marker: { size: 10, color: COLOR.lime, line: { color: '#0d0e1a', width: 1 } }, hoverinfo: 'skip' },
    ], layout({ xaxis: { title: 'predicted rate' }, yaxis: { title: 'ranking score', range: [0, Math.max(...gated) * 1.9] } }));
  }
  for (const id of ['l', 'q']) $(root, '#' + id).addEventListener('input', draw);
  return draw();
}

// ------------------------------------------------------------------ page
async function render(root) {
  root.innerHTML = `
  <section>
    <h1 style="font-size:clamp(2rem,5vw,3.4rem)">${CT('math.title')}</h1>
    <div class="lede prose">${C('math.intro')}</div>
    <div class="prose">${C('math.code')}</div>
    <details><summary>${CT('math.glossary.title')}</summary><div class="prose">${C('math.glossary')}</div></details>
  </section>

  <section>
    <h2>${CT('math.ideas.title')}</h2>
    <div class="prose">${C('math.ideas.intro')}</div>
    <div class="grid2"><div class="card prose"><h3>${CT('math.ideas.1.title')}</h3>${C('math.ideas.1.body')}</div><div class="card prose"><h3>${CT('math.ideas.2.title')}</h3>${C('math.ideas.2.body')}</div></div>
  </section>

  <section>
    <h2>${CT('math.methods.title')}</h2>
    <div class="prose">${C('math.methods.intro')}</div>
    <div class="grid2"><div class="card prose"><h3>${CT('math.methods.gibbs.title')}</h3>${C('math.methods.gibbs.body')}</div><div class="card prose"><h3>${CT('math.methods.cavi.title')}</h3>${C('math.methods.cavi.body')}</div></div>
  </section>

  <section>
    <h2>${CT('math.models.title')}</h2>
    <div class="prose">${C('math.models.intro')}</div>
    <label class="field" for="model-select">${CT('math.models.choose')}</label>
    <select id="model-select" style="width:min(100%,860px)">${KEYS.map(([m]) => `<option value="${m}">${optionLabel(m)}</option>`).join('')}</select>
    <div id="model-panel" style="margin-top:8px"></div>
  </section>

  <section>
    <h2>${CT('math.beta.title')}</h2>
    <div class="prose">${C('math.beta.intro')}</div>
    <div class="card" id="beta-widget"></div>
    <div class="prose" style="margin-top:14px">${C('math.beta.after')}</div>
  </section>

  <section>
    <h2>${CT('math.gate.title')}</h2>
    <div class="prose">${C('math.gate.intro')}</div>
    <div class="card" id="gate-widget"></div>
  </section>`;
  const panel = $(root, '#model-panel'), sel = $(root, '#model-select');
  const short = (m) => KEYS.find(([k]) => k === m)[1];
  const show = () => { panel.innerHTML = modelPanel(short(sel.value)); renderMath(panel); };
  sel.addEventListener('change', show);
  show();
  renderMath(root);
  await Promise.all([betaWidget($(root, '#beta-widget')), gateWidget($(root, '#gate-widget'))]);
}
export default { title: 'Math', render };
