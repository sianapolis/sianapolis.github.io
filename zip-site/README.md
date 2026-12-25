# ZIP simulation engine (browser + Node)

Pure-JavaScript port of the five models in `simulation.py` (PF, HPF, ZIP-MF, ZIP-HPF, ZIP-HPF Pooled): data generators,
CAVI, and Gibbs (including an exact Polya-Gamma sampler). No dependencies, ES modules, runs in a Web Worker.

    engine/rng.js      seedable RNG + exact Gamma/Beta/Poisson/Binomial/Multinomial/Polya-Gamma samplers
    engine/models.js   generate(), caviGen(), gibbsGen()   (generators: yield per iteration, return the fit)
    engine/metrics.js  MSE and log-lambda R^2 (45-degree-line definition used in the dissertation)
    engine/limits.js   hard caps + cost estimate for the live sandbox
    engine/job.js      time-sliced, cancellable job runner (used by the worker)
    worker/sim-worker.js   postMessage API: check / run / cancel

Validation: `SIM_PY=/path/to/simulation.py node tests/run_all.mjs`
Benchmarks: `node tests/bench_caps.mjs`, `node tests/sandbox_gap.mjs`

## Initialisation (important)
`simulation.py` starts all K factors identically. In exact arithmetic they then never separate, and the CAVI result is decided by
floating-point rounding noise. This engine defaults to a seeded random start, x(1 + 0.1*U(0,1)), as in `zip-library`.
Pass `init: 'symmetric'` to reproduce simulation.py's start (a JS port then stays exactly symmetric, i.e. degenerate), or
`init: {Theta, B}` to inject a start (used by the parity tests).
