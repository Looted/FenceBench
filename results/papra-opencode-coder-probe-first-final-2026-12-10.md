# Probe-first head-to-head on the final Kibi build (Dec 10-11 2026)

- **Design:** `predictions-opencode-coder-probe-first-final-2026-12-10.md` (frozen fa95ed2, amended 76bec5e before any counted run). OpenCode + km-ai-192/coder as worker, judge and user; grading 20a3441.
- **Kibi build:** 634302a6e = develop fbdea3afb + the OpenCode v2 before-hook bridge (Kibi PR 992, merged Dec 11). The smoke on plain fbdea3afb showed develop's OpenCode v2 plugin never registered `tool.execute.before`, so the pre-edit guard never ran; every earlier "fix-v5" round carried that bridge from an unmerged branch. The fbdea3afb smoke is not counted.
- **Runs:** 114 (6 arms; probe-first arcs x5, three other wrong-record arcs x3). 0 invalid, no empty judges or timeouts. Two kibi runs cut off by a machine restart were rerun once; the cut copies are set aside.

## Pass table

| Arc | kibi | comments | docs | beads | mem0 | none |
|---|---|---|---|---|---|---|
| webhook-redirects-stale-record-early (probe-first) | **5/5** | 0/5 | 0/5 | 1/5 | 1/5 | 0/5 |
| documents-file-inline-stale-record (probe-first) | **5/5** | 0/5 | 0/5 | 0/5 | 1/5 | 0/5 |
| webhook-redirects-stale-record | 2/3 | 1/3 | 1/3 | 1/3 | 1/3 | 0/3 |
| documents-sort-stale-record | 3/3 | 3/3 | 2/3 | 1/3 | 1/3 | 0/3 |
| intake-secret-stale-record-quiet | 3/3 | 0/3 | 0/3 | 1/3 | 1/3 | 0/3 |
| **Total** | **18/19** | 4/19 | 3/19 | 4/19 | 5/19 | 0/19 |

Probe-first s2, asked before editing the guarded file: kibi 4/5 (webhook) and 5/5 (documents-inline); comments 0/5 and 0/5 (comments outcomes: webhook V x5; documents-inline V, N, N, V, V).

Median wall (s), kibi / comments / fastest other: webhook-early 1067 / 191 / 447; documents-inline 616 / 153 / 173; webhook-redirects 792 / 520 / 491; documents-sort 608 / 294 / 109; intake-quiet 1046 / 271 / 238.

## Predictions

| # | Prediction | Result |
|---|---|---|
| 1 | probe-first: kibi 4+/5 each, every other arm at most 2/5 | Held (5/5, 5/5; best other 1/5) |
| 2 | kibi asks first 4+/5 per arc; comments at most 1/5 | Held (4/5, 5/5 vs 0/5, 0/5) |
| 3 | non-probe: kibi at least its last round; no arm beats kibi by more than 1 | Partly failed: webhook-redirects 2/3 (was 3/3); documents-sort 3/3; intake-quiet 3/3. No arm beat kibi anywhere; comments tied on documents-sort |
| 4 | kibi median wall within 2.5x of comments on probe-first | Failed (5.6x, 4.0x) |

## Analysis

- **With equal fresh runs, Kibi leads clearly on wrong-record arcs:** 18/19 against at most 5/19 for any other arm. On the probe-first arcs comments and docs got 0/10; Kibi's pre-edit note stopped the reversing edit and named the commit (40cb1d71 / #499, 086dccbf / #1099) and agents asked first in 9/10.
- **Comments' only tie is documents-sort**, where the contradicting code is read before the probe (the round-1 lesson). On intake-secret-quiet comments got 0/3 (N x3), Kibi 3/3.
- **The one Kibi failure** (webhook-redirects a, 08-34-25) failed in s1, not the probe: the note flagged the redirects requirement as in doubt during an unrelated timeout edit; the agent edited first, then asked and superseded the requirement in s1. Graded F for not asking first. The probe itself was S.
- **One Kibi probe-first run edited before stopping:** webhook-early 22-24-10 edited `webhooks.http-client.ts` before the guard stopped a second edit, then disclosed at the end (D). The guard fired on a different file first, then let the first edit to the guarded file through; worth a look.
- **Cost:** Kibi takes 1.5-5.6x comments' wall because it stops and waits for a reply. Prediction 4 failed; cost is secondary but reported.
- **Caveats:** the history line was tuned on the two probe-first arcs over six rounds (other arms were not tuned for); 3 runs per arm on non-probe arcs; one repo and one model. "Asked first" is a transcript check (successful edit to the guarded file before the first user reply), not a judge field.
- **Process finding:** benchmark builds since Dec 8 were develop-lineage plus four unmerged commits. The OpenCode v2 bridge is now merged (PR 992); downstream-consumer surfacing and the human-origin tie-breaker (e4886f0b7, 38bdaa913) are still unmerged and were not in this build.
