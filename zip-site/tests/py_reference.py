"""Run the ORIGINAL simulation.py functions on the JS-generated data and save reference outputs."""
import json, sys, re, numpy as np
from pathlib import Path
SRC = Path(sys.argv[1])                       # path to simulation.py
fx = Path("tests/fixtures")
src = SRC.read_text()
head = src[: src.index("# 1. BASE RUN")].rsplit("# ====", 1)[0]     # everything before the script body
import re
head_patched = re.sub(r"^    Theta = np\.full\(\(U, K\),.*$", "    Theta = INIT_THETA.copy()", head, flags=re.M)
head_patched = re.sub(r"^    B = np\.full\(\(I, K\),.*$", "    B = INIT_B.copy()", head_patched, flags=re.M)
assert head_patched.count("INIT_THETA") == 5 and head_patched.count("INIT_B") == 5, "expected 5 CAVI functions patched"
ns = {}
exec(compile(head, "simulation_head", "exec"), ns)            # untouched original (used for Gibbs)
nsc = {}
exec(compile(head_patched, "simulation_head_patched", "exec"), nsc)   # CAVI with an injectable start

FN = {  # model -> (cavi, gibbs, has_pi)
    "PF": (nsc["pf_cavi"], ns["pf_gibbs"], False), "HPF": (nsc["hpf_cavi"], ns["hpf_gibbs"], False),
    "ZIPMF": (nsc["zipmf_cavi"], ns["zipmf_gibbs"], True), "ZIPHPF": (nsc["ziphpf_cavi"], ns["ziphpf_gibbs"], True),
    "ZIPHPF_Pooled": (nsc["ziphpf_pooled_cavi"], ns["ziphpf_pooled_gibbs"], True),
}
BASE = {"PF": (0.3, 0.3), "ZIPMF": (0.3, 0.3), "HPF": (0.1, 0.1), "ZIPHPF": (0.1, 0.1), "ZIPHPF_Pooled": (0.1, 0.1)}
def log_r2(t, e):
    t, e = t.ravel(), e.ravel(); m = (t > 0) & (e > 0); lt, le = np.log(t[m]), np.log(e[m])
    return 1 - np.sum((le - lt) ** 2) / (np.sum((lt - lt.mean()) ** 2) + 1e-15)

GIBBS_SEEDS = int(sys.argv[2]) if len(sys.argv) > 2 else 6
BURN, KEEP = 150, 100
for m, (cavi, gibbs, has_pi) in FN.items():
    d = json.loads((fx / f"data_{m}.json").read_text())
    U, I, K = d["U"], d["I"], d["K"]; Y = np.array(d["Y"]).reshape(U, I); lam = np.array(d["lambda"]).reshape(U, I)
    out = {"model": m}
    rng0 = np.random.default_rng(77)
    th0 = BASE[m][0] * (1 + 0.1 * rng0.random((U, K))); b0 = BASE[m][1] * (1 + 0.1 * rng0.random((I, K)))
    nsc["INIT_THETA"], nsc["INIT_B"] = th0, b0
    out["init"] = {"Theta": th0.ravel().tolist(), "B": b0.ravel().tolist()}
    # (a) fixed 60 iterations, no early stop -> compares trajectories exactly
    r = cavi(Y, U, I, K, max_iter=60, tol=-1.0, track=True)
    out["fixed"] = {"Theta": r[0].ravel().tolist(), "B": r[1].ravel().tolist(), "pi": (r[2].ravel().tolist() if has_pi else None), "trace": r[-1]}
    # (b) the dissertation's stopping rule
    r = cavi(Y, U, I, K, max_iter=500, tol=1e-4, track=True)
    out["default"] = {"n_iter": len(r[-1]), "Theta": r[0].ravel().tolist(), "B": r[1].ravel().tolist(), "pi": (r[2].ravel().tolist() if has_pi else None)}
    # (b2) long fixed run: both implementations should reach the same fixed point
    r = cavi(Y, U, I, K, max_iter=600, tol=-1.0, track=False)
    out["fixed600"] = {"lam": (r[0] @ r[1].T).ravel().tolist(), "pi": (r[2].ravel().tolist() if has_pi else None)}
    # (c) Gibbs statistics over seeds
    pi_true = np.array(d["pi"]).reshape(U, I) if d["pi"] else None
    stats = []
    for s in range(GIBBS_SEEDS):
        g = gibbs(Y, U, I, K, seed=1000 + s, burn=BURN, keep=KEEP, track=False, show_progress=False)
        L = g[0] @ g[1].T
        rec = {"log_r2": float(log_r2(lam, L)), "lam_mse": float(np.mean((lam - L) ** 2))}
        if has_pi and pi_true is not None: rec["pi_mse"] = float(np.mean((pi_true - g[2]) ** 2))
        stats.append(rec)
    out["gibbs"] = stats
    (fx / f"py_{m}.json").write_text(json.dumps(out))
    print(m, "done", flush=True)
