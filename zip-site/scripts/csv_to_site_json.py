#!/usr/bin/env python
"""Convert the five CSVs written by simulation.py into one JSON file for the site.

    python scripts/csv_to_site_json.py --csv-dir /path/to/csvs --out site/data/sim/canonical.json
"""
import argparse, json, math
from pathlib import Path
import pandas as pd

KEY = {"PF": "PF", "HPF": "HPF", "ZIP-MF": "ZIPMF", "ZIP-HPF": "ZIPHPF", "ZIP-HPF-Pooled": "ZIPHPF_Pooled"}
FILES = ["base_run_mse2", "misspecification_check", "parametrisation_isolation_check", "replication_raw", "replication_summary"]


def clean(df):
    rows = []
    for rec in df.to_dict("records"):
        rows.append({k: (None if isinstance(v, float) and math.isnan(v) else v) for k, v in rec.items()})
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv-dir", required=True)
    ap.add_argument("--out", default="site/data/sim/canonical.json")
    a = ap.parse_args()
    d = Path(a.csv_dir)
    data = {n: pd.read_csv(d / f"{n}.csv") for n in FILES}
    for n in ("base_run_mse2", "replication_raw", "replication_summary"):
        data[n]["model"] = data[n]["model"].map(KEY)
        assert data[n]["model"].notna().all(), f"unexpected model name in {n}"
    out = {"base_run": clean(data["base_run_mse2"]), "misspecification": clean(data["misspecification_check"]),
           "isolation": clean(data["parametrisation_isolation_check"]), "replication_raw": clean(data["replication_raw"]),
           "replication_summary": clean(data["replication_summary"]),
           "n_replicates": int(data["replication_raw"]["replicate"].nunique())}
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    Path(a.out).write_text(json.dumps(out, separators=(",", ":")))
    print(f"wrote {a.out}: {out['n_replicates']} replicates, {len(out['replication_raw'])} raw rows")


if __name__ == "__main__":
    main()
