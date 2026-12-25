#!/usr/bin/env python
"""Parameter-isolation check repeated over fresh datasets (CAVI): fit ZIP-HPF (independent Beta prior) and ZIP-HPF Pooled
to the SAME pooled-exposure data and compare the exposure-probability error. Uses your simulation.py functions unchanged.

    python scripts/isolation_replicate.py --sim /path/to/simulation.py --n 50 --out site/data/sim/isolation_replicated.json
"""
import argparse, json
from pathlib import Path
import numpy as np


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sim", required=True); ap.add_argument("--n", type=int, default=50)
    ap.add_argument("--seed0", type=int, default=9000); ap.add_argument("--out", default="site/data/sim/isolation_replicated.json")
    a = ap.parse_args()
    src = Path(a.sim).read_text(); head = src[: src.index("# 1. BASE RUN")].rsplit("# ====", 1)[0]
    ns = {}; exec(compile(head, "simulation_head", "exec"), ns)
    U, I, K = 100, 500, 50
    mse = lambda x, y: float(np.mean((x - y) ** 2))
    ind, poo = [], []
    for r in range(a.n):
        Y, T, B, pi, c, d, rr, v = ns["gen_ziphpf_pooled_data"](U, I, K, a.seed0 + r)
        ind.append(mse(pi, ns["ziphpf_cavi"](Y, U, I, K)[2])); poo.append(mse(pi, ns["ziphpf_pooled_cavi"](Y, U, I, K)[2]))
    ind, poo = np.array(ind), np.array(poo); ratio = ind / poo
    res = {"n": a.n, "size": [U, I, K], "algo": "CAVI", "seed0": a.seed0,
           "independent_mean": float(ind.mean()), "independent_sd": float(ind.std(ddof=1)),
           "pooled_mean": float(poo.mean()), "pooled_sd": float(poo.std(ddof=1)),
           "ratio_median": float(np.median(ratio)), "ratio_min": float(ratio.min()), "ratio_max": float(ratio.max())}
    Path(a.out).parent.mkdir(parents=True, exist_ok=True); Path(a.out).write_text(json.dumps(res, indent=1)); print(json.dumps(res, indent=1))


if __name__ == "__main__":
    main()
