"""Prints a table of k6 --summary-export files: python3 load/summarize.py <results-dir>"""
import json, sys, glob, statistics, os

d = sys.argv[1]
print(f"{'scenario':<10} {'run':<4} {'req/s':>8} {'p50 ms':>8} {'p95 ms':>8} {'p99 ms':>8} {'fail %':>7} {'checks':>8} {'reqs':>7}")
for scen in ["landing", "signin", "dashboard"]:
    rows = []
    for f in sorted(glob.glob(os.path.join(d, f"{scen}-run*.json"))):
        m = json.load(open(f))["metrics"]
        dur = m["http_req_duration"]
        row = dict(
            rps=m["http_reqs"]["rate"], p50=dur["med"], p95=dur["p(95)"], p99=dur["p(99)"],
            fail=m["http_req_failed"]["value"] * 100, checks=m["checks"]["value"] * 100, reqs=m["http_reqs"]["count"],
        )
        rows.append(row)
        print(f"{scen:<10} {f[-6]:<4} {row['rps']:>8.1f} {row['p50']:>8.1f} {row['p95']:>8.1f} {row['p99']:>8.1f} {row['fail']:>7.2f} {row['checks']:>7.1f}% {row['reqs']:>7}")
    if rows:
        med = lambda k: statistics.median(r[k] for r in rows)
        print(f"{scen:<10} {'MED':<4} {med('rps'):>8.1f} {med('p50'):>8.1f} {med('p95'):>8.1f} {med('p99'):>8.1f} {med('fail'):>7.2f} {med('checks'):>7.1f}% {sum(r['reqs'] for r in rows):>7}")
