// Page 4. The wording is in content/copy.md (keys starting about.). Names and links are here: edit PROFILE.
import { C, CT } from '../copy.js';

const PROFILE = {
  name: 'Anaïs Mathilde La Chon',
  email: 'anais.lachon.lth@gmail.com',
  linkedin: 'https://www.linkedin.com/in/anaislachon',
  github: 'https://github.com/sianapolis',
  cv: 'assets/CV.pdf',           // replace the file site/assets/CV.pdf with your own
};
const item = (pre, n) => `<li><h3>${CT(`${pre}.${n}.title`)}</h3><div class="when">${CT(`${pre}.${n}.when`)}</div><div class="prose" style="margin-top:6px">${C(`${pre}.${n}.body`)}</div></li>`;

function render(root) {
  root.innerHTML = `
  <section>
    <div style="display:flex;gap:24px;align-items:center;flex-wrap:wrap">
      <div class="avatar" role="img" aria-label="Placeholder portrait with initials">AL</div>
      <div>
        <h1 style="font-size:clamp(2rem,5vw,3.2rem);margin-bottom:.2em">${PROFILE.name}</h1>
        <div class="lede prose" style="margin:0">${C('about.headline')}</div>
      </div>
    </div>
    <div class="prose" style="margin-top:20px">${C('about.bio')}</div>
    <p style="display:flex;gap:10px;flex-wrap:wrap">
      <a class="btn" style="text-decoration:none" href="mailto:${PROFILE.email}">Email me</a>
      <a class="btn ghost" style="text-decoration:none" href="${PROFILE.linkedin}" rel="noopener">LinkedIn</a>
      <a class="btn ghost" style="text-decoration:none" href="${PROFILE.github}" rel="noopener">GitHub</a>
      <a class="btn ghost" style="text-decoration:none" href="${PROFILE.cv}">Download my CV</a>
    </p>
  </section>
  <section><h2>${CT('about.exp.title')}</h2><div class="prose">${C('about.exp.intro')}</div><ul class="timeline">${[1, 2].map((n) => item('about.role', n)).join('')}</ul></section>
  <section><h2>${CT('about.edu.title')}</h2><div class="prose">${C('about.edu.intro')}</div><ul class="timeline">${[1, 2].map((n) => item('about.edu', n)).join('')}</ul></section>
  <section>
    <h2>${CT('about.skills.title')}</h2><div class="prose">${C('about.skills.intro')}</div>
    <div class="grid3">${[1, 2, 3].map((n) => `<div class="card"><h3>${CT(`about.skills.${n}.title`)}</h3>${C(`about.skills.${n}.body`)}</div>`).join('')}</div>
  </section>`;
}
export default { title: 'About', render };
