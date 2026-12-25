import { M } from '../ui.js';
import { C, CT } from '../copy.js';

// The funnel table is data, not prose, so it lives here: [label, number]. The dissertation's numbers.
const FUNNEL = [
  ['Users in the dataset', '992'], ['Listening events, 2005 to 2009', '19{,}157{,}500'], ['Distinct tracks', '1{,}485{,}078'],
  ['Distinct listener-track pairs', '4{,}608{,}880'], ['Share of the listener-by-track table that is empty', '99.69\\%'],
  ['Listeners with events in 2009', '920'], ['Listeners left after removing rarely active listeners and rarely played tracks', '866'],
  ['Tracks played by the sparsest 250 listeners', '33{,}694'], ['Typical share of empty entries among those 250 listeners', '99.83\\%'],
];

function render(root) {
  root.innerHTML = `
  <section>
    <h1 style="font-size:clamp(2rem,5vw,3.4rem)">${CT('lastfm.title')}</h1>
    <div class="lede prose">${C('lastfm.intro')}</div>
    <div class="note warn">${C('lastfm.status')}</div>
  </section>

  <section>
    <h2>${CT('lastfm.data.title')}</h2>
    <div class="prose">${C('lastfm.data.intro')}${C('lastfm.data.body')}</div>
    <details>
      <summary>${CT('lastfm.details.summary')}</summary>
      <div class="prose">${C('lastfm.details.body')}</div>
      <dl class="kv" style="grid-template-columns:1fr auto">${FUNNEL.map(([k, v]) => `<dt>${k}</dt><dd>${M(v)}</dd>`).join('')}</dl>
      <div class="prose"><p class="muted">${CT('lastfm.details.note')}</p></div>
    </details>
  </section>

  <section>
    <h2>${CT('lastfm.coming.title')}</h2>
    <div class="prose">${C('lastfm.coming.intro')}</div>
    <div class="grid2">${[1, 2, 3, 4].map((n) => `<div class="card"><span class="tag todo">Waiting for results</span><h3>${CT(`lastfm.coming.${n}.title`)}</h3>${C(`lastfm.coming.${n}.body`)}</div>`).join('')}</div>
  </section>`;
}
export default { title: 'Last.fm', render };
