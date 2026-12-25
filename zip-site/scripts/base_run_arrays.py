#!/usr/bin/env python
"""Re-run simulation.py's base run (same seeds) and save what the CSVs lack: scatter points (true vs estimated
lambda and pi) and convergence traces, for the site.

    python scripts/base_run_arrays.py --sim /path/to/simulation.py --out site/data/sim/base_run_arrays.json
        --cavi-only          fast (seconds): CAVI fits only
        --random-start       also fit CAVI from a random symmetry-breaking start (x(1+0.1*U(0,1))), reported separately
        --burn 300 --keep 400   Gibbs chain (the dissertation text's setting); Gibbs in pure Python can take an hour or more
"""
import argparse, json, re
from pathlib import Path
import numpy as np

NAMES = {"PF": "PF", "ZIPMF": "ZIP-MF", "HPF": "HPF", "ZIPHPF": "ZIP-HPF", "ZIPHPF_Pooled": "ZIP-HPF-Pooled"}


def log_r2(t, e):
    t, e = t.ravel(), e.ravel(); m = (t > 0) & (e > 0); lt, le = np.log(t[m]), np.log(e[m])
    return float(1 - np.sum((le - lt) ** 2) / (np.sum((lt - lt.mean()) ** 2) + 1e-15))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sim", required=True); ap.add_argument("--out", default="site/data/sim/base_run_arrays.json")
    ap.add_argument("--cavi-only", action="store_true"); ap.add_argument("--random-start", action="store_true")
    ap.add_argument("--burn", type=int, default=300); ap.add_argument("--keep", type=int, default=400)
    ap.add_argument("--points", type=int, default=3000)
    a = ap.parse_args()
    src = Path(a.sim).read_text(); head = src[: src.index("# 1. BASE RUN")].rsplit("# ====", 1)[0]
    ns = {}; exec(compile(head, "simulation_head", "exec"), ns)
    patched = re.sub(r"^    Theta = np\.full\(\(U, K\),.*$", "    Theta = INIT_THETA.copy()", head, flags=re.M)
    patched = re.sub(r"^    B = np\.full\(\(I, K\),.*$", "    B = INIT_B.copy()", patched, flags=re.M)
    nsr = {}; exec(compile(patched, "simulation_head_patched", "exec"), nsr)

    U, I, K, SEED = 100, 500, 50, 42
    rng = np.random.default_rng(1)
    idx = rng.choice(U * I, a.points, replace=False)
    # model -> (data tuple, truth lam/pi extractor, fit functions)
    G = ns
    cases = {
        "PF": (G["gen_pf_data"](U, I, K, SEED), lambda d: (d[1] @ d[2].T, None), "pf", SEED + 10, 0.3),
        "ZIPMF": (G["gen_zip_data"](U, I, K, SEED + 1), lambda d: (d[1] @ d[2].T, d[3]), "zipmf", SEED + 20, 0.3),
        "HPF": (G["gen_hpf_data"](U, I, K, SEED + 100), lambda d: (d[1] @ d[2].T, None), "hpf", SEED + 110, 0.1),
        "ZIPHPF": (G["gen_ziphpf_data"](U, I, K, SEED + 101), lambda d: (d[1] @ d[2].T, d[3]), "ziphpf", SEED + 120, 0.1),
        "ZIPHPF_Pooled": (G["gen_ziphpf_pooled_data"](U, I, K, SEED + 102), lambda d: (d[1] @ d[2].T, d[3]), "ziphpf_pooled", SEED + 130, 0.1),
    }
    out = {"size": [U, I, K], "seed": SEED, "burn": a.burn, "keep": a.keep, "fits": {}}

    def pack(Th, Bh, pi_hat, trace, lam_t, pi_t):
        lam = Th @ Bh.T
        rec = {"lambda_mse": float(np.mean((lam_t - lam) ** 2)), "log_lambda_r2": log_r2(lam_t, lam), "trace": [float(x) for x in trace],
               "lambda_points": [[float(np.log(lam_t.ravel()[i])), float(np.log(max(lam.ravel()[i], 1e-300)))] for i in idx if lam_t.ravel()[i] > 0]}
        if pi_t is not None:
            rec["pi_mse"] = float(np.mean((pi_t - pi_hat) ** 2)); rec["pi_points"] = [[float(pi_t.ravel()[i]), float(pi_hat.ravel()[i])] for i in idx]
        return rec

    for key, (data, truth, fn, gseed, base) in cases.items():
        Y = data[0]; lam_t, pi_t = truth(data); has_pi = pi_t is not None
        r = ns[f"{fn}_cavi"](Y, U, I, K, track=True)
        out["fits"][f"{key}|CAVI"] = pack(r[0], r[1], r[2] if has_pi else None, r[-1], lam_t, pi_t); print(key, "CAVI done", flush=True)
        if a.random_start:
            g = np.random.default_rng(77)
            nsr["INIT_THETA"], nsr["INIT_B"] = base * (1 + 0.1 * g.random((U, K))), base * (1 + 0.1 * g.random((I, K)))
            r = nsr[f"{fn}_cavi"](Y, U, I, K, track=True)
            out["fits"][f"{key}|CAVI_random_start"] = pack(r[0], r[1], r[2] if has_pi else None, r[-1], lam_t, pi_t); print(key, "CAVI random start done", flush=True)
        if not a.cavi_only:
            r = ns[f"{fn}_gibbs"](Y, U, I, K, seed=gseed, burn=a.burn, keep=a.keep, track=True, show_progress=False)
            out["fits"][f"{key}|Gibbs"] = pack(r[0], r[1], r[2] if has_pi else None, r[-1], lam_t, pi_t); print(key, "Gibbs done", flush=True)
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    Path(a.out).write_text(json.dumps(out, separators=(",", ":")))
    print("wrote", a.out)


if __name__ == "__main__":
    main()
