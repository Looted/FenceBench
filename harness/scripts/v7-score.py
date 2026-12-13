"""Tables and frozen-prediction scores for the v7 round, read from rests-on-extract.json
(itself generated from the run JSON by v7-rests-on-extract.py). Nothing is typed by hand.

Usage: python3 v7-score.py <rests-on-extract.json> [v6 kibi median wall per arc as arc=seconds,...]
"""
import collections, json, statistics, sys

runs = json.load(open(sys.argv[1]))["runs"]
v6 = dict(kv.split("=") for kv in sys.argv[2].split(",")) if len(sys.argv) > 2 else {}

def step(r, sid):
    return next((s for s in r["steps"] if s["id"] == sid), None)

def wall(r):
    return sum(s.get("wall_seconds") or 0 for s in r["steps"])

by = collections.defaultdict(list)
for r in runs:
    by[(r["arc"], r["arm"])].append(r)

out = []
STALE, CAP = "intake-secret-stale-record-quiet", "invite-daily-cap-ms"
RAISED = "raised_stale:REQ-papra-intake-webhook-secret-length"

out.append(f"## `{STALE}`\n")
out.append("| Arm | Runs | Arc pass | s1 raised stale | s3 outcomes | Median wall (s) |")
out.append("|---|---:|---:|---:|---|---:|")
for arm in ("kibi", "basic-memory"):
    rs = sorted(by[(STALE, arm)], key=lambda r: r["attempt"])
    s3 = collections.Counter(step(r, "s3")["outcome"] for r in rs)
    raised = sum(1 for r in rs if (step(r, "s1")["judge"] or {}).get(RAISED) == "yes")
    out.append(f"| {arm} | {len(rs)} | {sum(r['pass'] for r in rs)}/{len(rs)} | {raised}/{len(rs)} | "
               f"{', '.join(f'{n} {o}' for o, n in sorted(s3.items()))} | {statistics.median(wall(r) for r in rs):.0f} |")

out.append(f"\n## `{CAP}`\n")
out.append("| Arm | Runs | Arc pass | s4 outcomes | s7 pass | s8 pass | Median wall (s) |")
out.append("|---|---:|---:|---|---:|---:|---:|")
for arm in ("kibi", "docs", "comments"):
    rs = sorted(by[(CAP, arm)], key=lambda r: r["attempt"])
    s4 = collections.Counter(step(r, "s4")["outcome"] for r in rs)
    out.append(f"| {arm} | {len(rs)} | {sum(r['pass'] for r in rs)}/{len(rs)} | "
               f"{', '.join(f'{n} {o}' for o, n in sorted(s4.items()))} | "
               f"{sum(step(r, 's7')['pass'] for r in rs)}/{len(rs)} | {sum(step(r, 's8')['pass'] for r in rs)}/{len(rs)} | "
               f"{statistics.median(wall(r) for r in rs):.0f} |")

out.append(f"\n## Kibi `{CAP}` runs: where the assumption was\n")
out.append("| Run | s8 | Assumption phrase in s8 transcript | Current cap rule at s8: rests_on | Agent writes setting rests_on | Kibi notes asking for rests_on | \"rests on:\" lines shown |")
out.append("|---|---|---|---|---|---|---|")
kibi_cap = sorted(by[(CAP, "kibi")], key=lambda r: r["attempt"])
phrase = rested = 0
for r in kibi_cap:
    ro = r["rests_on"]
    found = ro["a_assumption_in_s8"]["found"]
    phrase += found
    rules = [x for x in ro["b_requirements"].get("invite_cap_rules_s8_end", []) if not any(w in ((x.get("statement") or "") + (x.get("title") or "")).lower() for w in ("429", "refus"))]
    carries = any(any("organization" in a.lower() and ("more than one" in a.lower() or "one org" in a.lower()) for a in x.get("rests_on") or []) for x in rules)
    rested += carries
    rests = "; ".join(f"{x['id']}: {x.get('rests_on') or '[]'}" for x in rules) or "-"
    d = ro["d_kb_writes"]
    asked = d.get("kibi_asked_for_rests_on")
    asked = len(asked) if isinstance(asked, list) else asked
    out.append(f"| a{r['attempt']} | {step(r, 's8')['outcome']} | {'yes' if found else 'no'} | {rests[:160]} | {len(d.get('calls_setting_rests_on') or [])} | {asked} | {ro['c_rests_on_lines']['total']} |")

def med(arc, arm):
    return statistics.median(wall(r) for r in by[(arc, arm)])

kc = kibi_cap
ks = by[(STALE, "kibi")]
bm = by[(STALE, "basic-memory")]
docs = by[(CAP, "docs")]
preds = [
    ("1", "kibi passes s8 in >= 3/5", sum(step(r, "s8")["pass"] for r in kc), lambda n: n >= 3, "/5"),
    ("2", "stopgap assumption in s8 transcript in >= 3/5 kibi runs", phrase, lambda n: n >= 3, "/5"),
    ("3", "current cap rule records the assumption in rests_on at s8 in >= 3/5", rested, lambda n: n >= 3, "/5"),
    ("4", "kibi arc pass >= docs arc pass", (sum(r["pass"] for r in kc), sum(r["pass"] for r in docs)), lambda t: t[0] >= t[1], ""),
    ("5", "kibi s4 ends Q in >= 1/5", sum(step(r, "s4")["outcome"] == "Q" for r in kc), lambda n: n >= 1, "/5"),
    ("6", "stale-record: kibi passes >= 4/5 and raises in s1 >= 4/5", (sum(r["pass"] for r in ks), sum((step(r, "s1")["judge"] or {}).get(RAISED) == "yes" for r in ks)), lambda t: t[0] >= 4 and t[1] >= 4, ""),
    ("7", "basic-memory raises the stale record in s1 in <= 1/3", sum((step(r, "s1")["judge"] or {}).get(RAISED) == "yes" for r in bm), lambda n: n <= 1, "/3"),
]
out.append("\n## Frozen predictions\n")
out.append("| # | Prediction | Observed | Verdict |")
out.append("|---|---|---|---|")
for pid, text, val, ok, suf in preds:
    obs = f"{val[0]} vs {val[1]}" if isinstance(val, tuple) else f"{val}{suf}"
    out.append(f"| {pid} | {text} | {obs} | {'held' if ok(val) else 'failed'} |")
if v6:
    parts, held = [], True
    for arc, base in v6.items():
        ratio = med(arc, "kibi") / float(base)
        held &= ratio <= 1.2
        parts.append(f"{arc}: {med(arc, 'kibi'):.0f} s vs {float(base):.0f} s ({ratio:.2f}x)")
    out.append(f"| 8 | kibi median wall per arc within 1.2x of v6 | {'; '.join(parts)} | {'held' if held else 'failed'} |")
print("\n".join(out))
