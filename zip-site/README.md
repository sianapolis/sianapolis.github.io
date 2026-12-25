# Exposure-aware music recommendation: portfolio site (v0.1)

    site/        the website. This is what you deploy.
    tests/       validation: engine vs your Python, sampler tests, headless page tests (not deployed)
    README.md

## What is built
Home, Math (five models, two widgets), Simulation (parameters, dissertation results, live sandbox, scaling measurements),
Last.fm (dataset description; the interactive parts are waiting for the refit), About (placeholders marked).
The live sandbox runs the JavaScript engine in `site/engine/` in a Web Worker.

## Preview on your laptop
Do not double-click index.html: browsers block modules and workers for local files.

    cd site
    python3 -m http.server 8000      # then open http://localhost:8000

## Deploy (GitHub Pages)
1. Create a public repo named `sianapolis.github.io`.
2. Copy the CONTENTS of `site/` into the repo root (so `index.html` sits at the top level) and push.
3. Repo Settings, Pages, "Deploy from a branch", branch `main`, folder `/ (root)`.
The site appears at https://sianapolis.github.io/ within a couple of minutes. To update, edit, commit and push.

## Replace the placeholders
* Bio, headline, links: `site/js/pages/about.js` (the `PROFILE` block at the top).
* CV: save your amended PDF as `site/assets/CV.pdf` (it currently holds a placeholder page).
* Portrait: the circle with initials in `about.js`; swap in an `<img>` when you have one.
* The dissertation PDF is not included, by design.

## Tests
    npm install
    SIM_PY=/path/to/simulation.py node tests/run_all.mjs      # needs python3 with numpy, scipy, polyagamma, tqdm
What they cover: samplers (including Polya-Gamma), the JS CAVI against your original Python from an identical start, Gibbs against
Python statistically, generators, the job runner, and a headless-DOM run of every page.
What they do NOT cover: layout and visuals, real-browser behaviour, and speed on phones. Check those by hand.

## Third-party files in site/vendor
KaTeX (MIT), Plotly.js (MIT), Figtree and IBM Plex Mono (SIL Open Font License); licences are in `vendor/`.
