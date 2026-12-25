// Page 4. Placeholders are marked; replace the text in PROFILE and drop your CV at assets/CV.pdf.
const PROFILE = {
  name: 'Anaïs Mathilde La Chon',
  headline: 'Data scientist (MSc Statistics, LSE) specialising in recommender systems and Bayesian modelling.',
  bio: '[Placeholder bio: two or three sentences about what you build, what you are looking for, and what you are proud of.]',
  email: 'anais.lachon.lth@gmail.com',
  linkedin: 'https://www.linkedin.com/in/anaislachon',
  github: 'https://github.com/sianapolis',
  cv: 'assets/CV.pdf',
};
const ROLES = [
  { what: 'Data Analyst, Spark Commodities', when: 'Jul 2024 to May 2025', text: 'Proposed, built and maintained an analytics dashboard of client usage of the Spark platform, combined with sales data in weekly reports to inform commercial strategy. Used difference-in-differences analysis to measure the effect of new functionality.' },
  { what: 'Data Analyst, General Index', when: 'Dec 2023 to Jul 2024', text: 'Led a project to build a data-driven carbon offset credit pricing model, identifying and integrating non-standard datasets. Wrote 20+ custom tasks that automated commodities indexing.' },
];
const STUDY = [
  { what: 'MSc Statistics, London School of Economics', when: 'Sep 2025 to Sep 2026', text: 'Merit. Dissertation: zero-inflated Poisson factorisation for music recommendation. Modules include Bayesian machine learning, machine learning and data mining, and social network analysis.' },
  { what: 'BSc Economics and Economic History, London School of Economics', when: 'Sep 2020 to Jun 2023', text: 'Upper-second class honours.' },
];
const li = (r) => `<li><h3>${r.what}</h3><div class="when">${r.when}</div><p style="margin:6px 0 0">${r.text}</p></li>`;

function render(root) {
  root.innerHTML = `
  <section>
    <div style="display:flex;gap:24px;align-items:center;flex-wrap:wrap">
      <div class="avatar" role="img" aria-label="Placeholder portrait with initials">AL</div>
      <div>
        <h1 style="font-size:clamp(2rem,5vw,3.2rem);margin-bottom:.2em">${PROFILE.name}</h1>
        <p class="lede muted" style="margin:0">${PROFILE.headline}</p>
      </div>
    </div>
    <p style="margin-top:20px">${PROFILE.bio}</p>
    <p style="display:flex;gap:10px;flex-wrap:wrap">
      <a class="btn" style="text-decoration:none" href="mailto:${PROFILE.email}">Email me</a>
      <a class="btn ghost" style="text-decoration:none" href="${PROFILE.linkedin}" rel="noopener">LinkedIn</a>
      <a class="btn ghost" style="text-decoration:none" href="${PROFILE.github}" rel="noopener">GitHub</a>
      <a class="btn ghost" style="text-decoration:none" href="${PROFILE.cv}">Download CV (placeholder)</a>
    </p>
  </section>
  <section><h2>Experience</h2><ul class="timeline">${ROLES.map(li).join('')}</ul></section>
  <section><h2>Education</h2><ul class="timeline">${STUDY.map(li).join('')}</ul></section>
  <section>
    <h2>Skills</h2>
    <div class="grid3">
      <div class="card"><h3>Modelling</h3><p>Bayesian modelling, recommender systems, regression, causal inference (difference-in-differences), statistical inference.</p></div>
      <div class="card"><h3>Tools</h3><p>Python (pandas, NumPy, scikit-learn, TensorFlow), R, SQL, Excel, Stata.</p></div>
      <div class="card"><h3>Languages</h3><p>English, French and Mandarin (native).</p></div>
    </div>
  </section>`;
}
export default { title: 'About', render };
