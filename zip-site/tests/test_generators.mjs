// Compare JS data generators with simulation.py's on summary statistics (different RNGs, so distributional match only).
import { execSync } from 'child_process';
import { generate, MODELS } from '../site/engine/index.js';
const SIM = process.argv[2];
const py = JSON.parse(execSync(`python3 - <<'PY'
import numpy as np, json
from pathlib import Path
src = Path("${SIM}").read_text(); head = src[: src.index("# 1. BASE RUN")].rsplit("# ====", 1)[0]; ns = {}; exec(compile(head, "h", "exec"), ns)
G = {"PF": ns["gen_pf_data"], "HPF": ns["gen_hpf_data"], "ZIPMF": ns["gen_zip_data"], "ZIPHPF": ns["gen_ziphpf_data"], "ZIPHPF_Pooled": ns["gen_ziphpf_pooled_data"]}
out = {}
for m, g in G.items():
    rows = []
    for s in range(12):
        Y = g(60, 200, 20, 500 + s)[0]; rows.append([float((Y == 0).mean()), float(Y.mean()), float(np.log1p(Y).mean())])
    out[m] = rows
print(json.dumps(out))
PY`, { maxBuffer: 1e8 }).toString());
let fails = 0;
for (const m of MODELS) {
  const js = Array.from({ length: 12 }, (_, s) => { const Y = generate(m, 60, 200, 20, 900 + s).Y; let z = 0, t = 0, l = 0; for (const y of Y) { z += y === 0; t += y; l += Math.log1p(y); } return [z / Y.length, t / Y.length, l / Y.length]; });
  const names = ['zero fraction', 'mean count', 'mean log1p(count)'];
  const ok = names.map((n, j) => {
    const a = js.map((r) => r[j]), b = py[m].map((r) => r[j]);
    const mean = (x) => x.reduce((p, q) => p + q, 0) / x.length, sd = (x) => Math.sqrt(x.reduce((p, q) => p + (q - mean(x)) ** 2, 0) / (x.length - 1));
    const se = Math.sqrt(sd(a) ** 2 / a.length + sd(b) ** 2 / b.length), good = Math.abs(mean(a) - mean(b)) < 3.5 * se + 1e-9;
    if (!good) fails++;
    return `${n}: js ${mean(a).toFixed(3)} py ${mean(b).toFixed(3)} ${good ? 'ok' : 'MISMATCH'}`;
  });
  console.log(`${ok.every((x) => x.endsWith('ok')) ? 'PASS' : 'FAIL'}  ${m.padEnd(14)} ${ok.join(' | ')}`);
}
process.exit(fails ? 1 : 0);
