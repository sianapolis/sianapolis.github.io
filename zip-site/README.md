# Exposure-aware recommendation: portfolio site (v0.3)

    site/        the website. This is what you deploy.
    scripts/     turn simulation CSVs / re-runs into the JSON files in site/data/sim (not deployed)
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

## Edit the wording
All prose is in `site/content/copy.md`. See `EDITING.md` for how to edit it, check it and publish it.

## Replace the placeholders
* Bio and headline: `site/content/copy.md` (`about.bio`, `about.headline`). Name and links: `site/js/pages/about.js` (the `PROFILE` block).
* CV: save your amended PDF as `site/assets/CV.pdf` (it currently holds a placeholder page).
* Portrait: the circle with initials in `about.js`; swap in an `<img>` when you have one.
* The dissertation PDF is not included, by design.

## Updating the simulation results
    python scripts/csv_to_site_json.py --csv-dir /path/to/csvs --out site/data/sim/canonical.json
    python scripts/isolation_replicate.py --sim /path/to/simulation.py --n 50        # about 1 minute
    python scripts/base_run_arrays.py --sim /path/to/simulation.py --random-start    # CAVI only; add Gibbs by dropping --cavi-only

## Tests
    node tests/check_copy.mjs                                   # checks the wording file (fast, no Python needed)
    npm install
    SIM_PY=/path/to/simulation.py node tests/run_all.mjs      # needs python3 with numpy, scipy, polyagamma, tqdm
What they cover: samplers (including Polya-Gamma), the JS CAVI against your original Python from an identical start, Gibbs against
Python statistically, generators, the job runner, and a headless-DOM run of every page.
What they do NOT cover: layout and visuals, real-browser behaviour, and speed on phones. Check those by hand.

## Third-party files in site/vendor
KaTeX (MIT), Plotly.js (MIT), Figtree and IBM Plex Mono (SIL Open Font License); licences are in `vendor/`.
