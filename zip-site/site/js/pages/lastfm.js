import { $, M } from '../ui.js';

// Page 3 is built in stages. Until the refit results are exported into data/lastfm/, this page shows the dissertation
// dataset description and says plainly what is waiting. No numbers on this page are placeholders for results.
const FUNNEL_DISSERTATION = [
  ['Users in the dataset', '992'], ['Listening events, 2005 to 2009', '19,157,500'], ['Distinct tracks (MusicBrainz id, else artist + name)', '1,485,078'],
  ['Distinct user-track pairs', '4,608,880'], ['Sparsity of the user-track matrix', '99.69%'],
  ['Restricted to 2009: users', '920'], ['After iterated k-core filter (users with 50+ events, tracks with 5+ plays): users', '866'],
  ['Sparsest 250 users: tracks played by them', '33,694'], ['Median share of zeros among those 250 users', '99.83%'],
];

function render(root) {
  root.innerHTML = `
  <section>
    <h1 style="font-size:clamp(2rem,5vw,3.4rem)">Last.fm listening data</h1>
    <p class="lede muted">The real-data experiments: what the dataset looks like, how each model recommends for one listener, and how the models compare overall.</p>
    <p class="note warn"><strong>Status.</strong> The interactive parts of this page need a refit of all five models on a larger group of listeners (500 users, 78,532 tracks) that is still running. Until the results are exported, only the dataset description below is live. Nothing here is a mock-up of results.</p>
  </section>

  <section>
    <h2>The data</h2>
    <p>The Last.fm 1K dataset (Celma, 2010) records the listening histories of 992 users between 2005 and 2009: every play with a user, a timestamp, an artist and a track. Tracks are identified by MusicBrainz id where one exists and by artist plus track name for the 11.32% of rows where it is blank. Music is an extreme case of implicit feedback: a play costs nothing, and is often not a deliberate choice, so a single play is weak evidence and a zero is more likely to mean "never met" than "disliked".</p>
    <details>
      <summary>How the dissertation sample was built</summary>
      <p>To keep the dense user-track matrix in memory, the dissertation kept events from 2009 only, then filtered users and tracks together until stable, and finally took the 250 users with the highest share of zeros. The last 10 events per user are the test set, and the 10 before them the validation set. Five tracks the user never played are sampled per user as assumed zeros; they are reported separately because "never played in the window" is not proof of "never encountered".</p>
      <dl class="kv" style="grid-template-columns:1fr auto">${FUNNEL_DISSERTATION.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>
      <p class="muted">These are the dissertation's numbers. The refit uses a different filter (tracks with 5+ plays; the sparsest 500 users among those with 70+ events), so its funnel will differ and will be shown here once exported.</p>
    </details>
  </section>

  <section>
    <h2>Coming from the refit</h2>
    <div class="grid2">
      <div class="card"><span class="tag todo">Waiting for results</span><h3>Pick a listener</h3><p>Search listeners by the songs and artists they played; see their most played songs and artists, their 2009 activity with the train, validation and test windows marked, and a profile of their estimated tastes with credible intervals.</p></div>
      <div class="card"><span class="tag todo">Waiting for results</span><h3>Twenty recommendations</h3><p>Each model's top 20 for that listener, with confirmed plays marked by an icon as well as a colour. For the zero-inflated models, the rate, the exposure probability and the final score per track.</p></div>
      <div class="card"><span class="tag todo">Waiting for results</span><h3>All models compared</h3><p>Recall by model with the number of hits and 95% intervals bootstrapped over users, plus accuracy on real plays against sampled zeros, so the trade-off is visible. Switch between K = 50 and K = 100.</p></div>
      <div class="card"><span class="tag todo">Waiting for results</span><h3>What each listener looks like to the model</h3><p>Activity ${M('r_u')}, exposure tendency ${M('c_u')} and the strongest latent factors, each labelled by the tracks that load most on it. Models without a given parameter show "not in this model".</p></div>
    </div>
  </section>`;
}
export default { title: 'Last.fm', render };
