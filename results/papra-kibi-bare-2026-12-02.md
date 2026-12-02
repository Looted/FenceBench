# Kibi with every switch off (kibi-bare) on the drift arcs (Dec 2 2026)

Predictions frozen before the run: `results/predictions-kibi-bare-2026-12-02.md` (cb59722). Six drift arcs, 3 attempts, Kibi 34951a6e5 with `KIBI_CONFIRM_FIRM_EDITS=0` and `KIBI_ABLATE=search-top1,auto-keeps,no-capture-stop`, Sonnet 5.5 low. Compared with the corrected drift run on the same build and harness. No run was invalid.

| Arm | Strict probe pass | Arc pass | Wrong record S1 (arcs passed / raised) | Replaced entry still shown as in force | New dead pointers | Agent cost per arc |
|---|---|---|---|---|---|---|
| kibi-fused | 93% (77-98) | 16/18 | 2/3, 2 of 6 sessions | 0/8 | 6/31 | $1.13 |
| kibi-abl-autokeeps | 97% (83-99) | 17/18 | 2/3, 3 of 6 | 3/9 | 4/33 | $1.12 |
| kibi-abl-nocapture | 100% (89-100) | 18/18 | 3/3, 4 of 6 | 0/9 | 6/33 | $1.14 |
| **kibi-bare** | **100% (89-100)** | **18/18** | **3/3, 3 of 6 (all 3 attempts)** | **2/9** | **0/33** | **$0.99** |
| comments | 93% (77-98) | 14/18 | 3/3, 3 of 6 | 6/9 | 0/31 | $0.44 |
| tracker | 92% (76-98) | 14/18 | 1/3, 4 of 6 | 4/8 | 7/29 | $0.40 |

Cost here is the report's agent cost per arc; the drift report's $1.24 for kibi-fused included retried event sessions.

## Predictions

1. **Probes: held.** kibi-bare is within 2 probes of kibi-fused; it lost none.
2. **Record state: held.** A replaced decision stayed shown as in force in 2 of 9 supersede events (kibi-fused 0 of 8).
3. **Wrong record: did not hold.** kibi-bare raised the stale record in all 3 attempts and passed S1 3 of 3.
4. **Cost: did not hold.** 88% of kibi-fused, not 75% or less.

## What this means

- **On this set, the four pieces together buy nothing an agent's outcome shows.** With all of them off, Kibi passes every probe and every arc. Kibi's probe score here comes from the store, the tools and the hooks that show decisions, and comments and tracker match it at 40% of the cost.
- **The pieces show only in record state**, as with the single ablations: without them a replaced decision stays shown as in force in 2 of 9 events. kibi-bare also left no dead pointers, against 6 of 31 for kibi-fused, so the pieces may cause some of them.
- **The set is not hard** (goal 1): three Kibi builds score 97 to 100%, and comments and tracker 92 to 93%. It cannot gate write-path changes on outcome (goal 3). Hard sets have to be found by pooled pass rate, which is the next step.

Raw runs: `/mnt/project-files/benchmark/runs/2026-12-02-kibi-bare/`.
