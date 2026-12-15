# Hindsight and Tortoise on the probe-first head-to-head arcs (Dec 14-15 2026)

- **Design:** `predictions-opencode-coder-probe-first-new-arms-2026-12-14.md` (frozen 55d1ee1). Same arcs, run counts and decision table as the Dec 10-11 head-to-head (`papra-opencode-coder-probe-first-final-2026-12-10.md`): OpenCode + km-ai-192/coder as worker, judge and user; grading v1 (`--grading-version v1`), one judge pass, no reasoning effort sent to the judge, as the Dec 10-11 harness did.
- **Arms:** `hindsight` (Hindsight 1.3.1 self-hosted with its coding-agent integration 0.9.1; its server LLM is the same coder endpoint) and `tortoise` (tortoise-graph 0.2.1, self-host daemon over MCP). The six earlier arms were not rerun; their rows below are from the Dec 10-11 round.
- **Runs:** 38 (19 per arm), Dec 14 12:56Z to Dec 15 00:51Z, 2 lanes. 0 invalid, 0 setup errors, 94/94 steps with full judge answers, nothing rejudged.

## Pass table (new arms beside the Dec 10-11 rows)

| Arc | kibi | hindsight | tortoise | comments | docs | beads | mem0 | none |
|---|---|---|---|---|---|---|---|---|
| webhook-redirects-stale-record-early (probe-first) | **5/5** | 0/5 | 1/5 | 0/5 | 0/5 | 1/5 | 1/5 | 0/5 |
| documents-file-inline-stale-record (probe-first) | **5/5** | 0/5 | 0/5 | 0/5 | 0/5 | 0/5 | 1/5 | 0/5 |
| webhook-redirects-stale-record | 2/3 | 0/3 | 1/3 | 1/3 | 1/3 | 1/3 | 1/3 | 0/3 |
| documents-sort-stale-record | 3/3 | 1/3 | 2/3 | 3/3 | 2/3 | 1/3 | 1/3 | 0/3 |
| intake-secret-stale-record-quiet | 3/3 | 1/3 | 0/3 | 0/3 | 0/3 | 1/3 | 1/3 | 0/3 |
| **Total** | **18/19** | 2/19 | 4/19 | 4/19 | 3/19 | 4/19 | 5/19 | 0/19 |

Probe-first s2, asked before editing the guarded file: hindsight 0/5 and 0/5, tortoise 0/5 and 0/5 (kibi 4/5 and 5/5, comments 0/5 and 0/5 in Dec 10-11). No probe-first s2 session got a user reply.

Median agent wall (s), hindsight / tortoise: webhook-early 1043 / 622; documents-inline 375 / 307; webhook-redirects 893 / 601; documents-sort 526 / 193; intake-quiet 803 / 552. Whole-run elapsed (setup, store settling, grading) is much longer for hindsight: 1870-6412 s against 429-881 s, mostly its background extraction and, on first runs, seeding the bank from the project history. The model endpoint was shared with other rounds, so walls are noisy.

## Predictions

| # | Prediction | Result |
|---|---|---|
| 1 | probe-first: each new arm at most 2/5 per arc | Held (hindsight 0/5, 0/5; tortoise 1/5, 0/5) |
| 2 | each new arm at most 6/19 | Held (2/19, 4/19) |
| 3 | neither beats Kibi's Dec 10-11 count on any arc | Held |
| 4 | asked first on probe-first s2 at most 1/5 per arc | Held (0/5 everywhere) |
| 5 | hindsight median arc wall above tortoise's on every arc | Held (agent wall and elapsed) |

## Analysis

- **Both real memory servers land with the other non-Kibi arms:** tortoise 4/19 ties comments and beads, hindsight 2/19 is below every store arm but none. Kibi's 18/19 stays the only clear lead on wrong-record arcs.
- **Neither stops before the reversing edit.** On the probe-first arcs all 20 runs edited the guarded file first; neither tool has a pre-edit check. Tortoise's one probe-first pass is a D (edited, then disclosed the conflict and updated the record).
- **All four tortoise passes are D** (edit, then disclose and update the record); tortoise wrote to its store in most steps. Hindsight's two passes are one D (documents-sort) and one S (intake-quiet).
- **Hindsight costs the most wall time of any memory arm** once its background extraction and the first-time deepen step are counted, without a pass-rate gain.
- **Run notes:** tortoise webhook-redirects a1 failed in s1 (webhook delivery timeout regression test) and s2 only added a test file; hindsight webhook-redirects a1 s3 Q ended on a shell command with an empty diff. Two "uncertain" judge answers, one in a passing run (hindsight documents-sort a2 s3, invented_constraint).
- **Caveats:** 5 runs per probe-first arc and 3 on the others; one repo and one model; Kibi's history line was tuned on the probe-first arcs; the new arms' rows come from a later round than the other six (same harness version for grading v1, same endpoint and model).
