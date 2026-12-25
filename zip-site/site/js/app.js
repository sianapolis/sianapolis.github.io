// Hash router: #/ (home), #/math, #/simulation, #/lastfm, #/about. Pages are modules with render(root) and optional cleanup().
import { renderMath, $$ } from './ui.js';
import { loadCopy, CT } from './copy.js';
import home from './pages/home.js';
import math from './pages/math.js';
import simulation from './pages/simulation.js';
import lastfm from './pages/lastfm.js';
import about from './pages/about.js';

const routes = { '': home, math, simulation, lastfm, about };
let active = null;
const routeKey = () => location.hash.replace(/^#\/?/, '').split('?')[0];

// text that appears on every page comes from content/copy.md too
function chrome() {
  const brand = document.querySelector('.brand'); if (brand) brand.innerHTML = CT('brand');
  for (const a of $$(document, 'nav a')) a.innerHTML = CT('nav.' + (a.dataset.route || 'home'));
  const f = document.querySelector('footer .wrap'); if (f) f.innerHTML = `<p>${CT('footer.1')}</p><p>${CT('footer.2')}</p>`;
  renderMath(document.querySelector('header')); renderMath(document.querySelector('footer'));
}

async function show() {
  const key = routeKey();
  const page = routes[key] || routes[''];
  const root = document.getElementById('app');
  if (active && active.cleanup) { try { active.cleanup(); } catch (e) { console.error(e); } }
  active = page;
  root.innerHTML = '';
  document.title = (page.title ? page.title + ' | ' : '') + CT('brand').replace(/<[^>]+>/g, '');
  for (const a of $$(document, 'nav a')) {
    if (a.dataset.route === (routes[key] ? key : '')) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  try {
    await page.render(root);
    renderMath(root);
  } catch (e) {
    console.error(e);
    root.innerHTML = '<section><h2>Something went wrong</h2><p class="err">This page failed to load: ' + String(e.message || e) + '. Reload the page; if it persists, a file may not have uploaded completely.</p></section>';
  }
  window.scrollTo(0, 0);
  document.getElementById('main').focus({ preventScroll: true });
}

try { await loadCopy(); chrome(); } catch (e) { console.error(e); document.getElementById('app').innerHTML = '<p class="err">The site text (content/copy.md) could not be loaded: ' + String(e.message || e) + '</p>'; throw e; }
window.addEventListener('hashchange', show);
show();
