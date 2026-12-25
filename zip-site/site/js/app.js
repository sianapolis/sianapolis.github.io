// Hash router: #/ (home), #/math, #/simulation, #/lastfm, #/about. Pages are modules with render(root) and optional cleanup().
import { renderMath, $$ } from './ui.js';
import home from './pages/home.js';
import math from './pages/math.js';
import simulation from './pages/simulation.js';
import lastfm from './pages/lastfm.js';
import about from './pages/about.js';

const routes = { '': home, math, simulation, lastfm, about };
let active = null;

const routeKey = () => location.hash.replace(/^#\/?/, '').split('?')[0];

async function show() {
  const key = routeKey();
  const page = routes[key] || routes[''];
  const root = document.getElementById('app');
  if (active && active.cleanup) { try { active.cleanup(); } catch (e) { console.error(e); } }
  active = page;
  root.innerHTML = '';
  document.title = (page.title ? page.title + ' | ' : '') + 'Exposure-aware music recommendation';
  for (const a of $$(document, 'nav a')) {
    if (a.dataset.route === (routes[key] ? key : '')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  try {
    await page.render(root);
    renderMath(root);
  } catch (e) {
    console.error(e);
    root.innerHTML = '<section><h2>Something went wrong</h2><p class="err">This page failed to load: ' + String(e.message || e) + '. Reload the page; if it persists, the files may not have uploaded completely.</p></section>';
  }
  window.scrollTo(0, 0);
  document.getElementById('main').focus({ preventScroll: true });
}
window.addEventListener('hashchange', show);
show();
