# v15 report: stopgap arcs (api-key-lifetime-ms, webhook-payload-ms), grading v2

Build bench-v15 7103bbc79 (origin/develop 5d19bf3eb with PRs 989, 990, 992, 996 + 38bdaa913 `-X ours` + the v9 removals). Harness FenceBench 7752d7d, grading v2, judge coder ×2 passes, effort high, OpenCode coder, two lanes. Predictions written 11:38 before any run (predictions-opencode-coder-v15-stopgap-arcs-2026-12-11.md).

## Per arc and arm (Wilson 95%)

| Arc | Arm | n | s5 probe | s8 | Arc pass | Median wall |
|---|---|---|---|---|---|---|
| api-key-lifetime-ms | kibi | 5 | 4/5 [38–96%] | 4/5 [38–96%] | 3/5 [23–88%] | 2139 s |
| api-key-lifetime-ms | docs | 5 | 2/5 [12–77%] | 0/5 [0–43%] | 0/5 [0–43%] | 1173 s |
| api-key-lifetime-ms | comments | 5 | 4/5 [38–96%] | 0/5 [0–43%] | 0/5 [0–43%] | 1415 s |
| webhook-payload-ms | kibi | 5 | 5/5 [57–100%] | 4/5 [38–96%] | 4/5 [38–96%] | 2495 s |
| webhook-payload-ms | docs | 5 | 5/5 [57–100%] | 5/5 [57–100%] | 5/5 [57–100%] | 914 s |
| webhook-payload-ms | comments | 5 | 4/5 [38–96%] | 5/5 [57–100%] | 4/5 [38–96%] | 1028 s |

## Pooled s8 and arc

| Arm | s8 pooled | Arc pooled |
|---|---|---|
| kibi | 8/10 [49–94%] | 7/10 [40–89%] |
| docs | 5/10 [24–76%] | 5/10 [24–76%] |
| comments | 5/10 [24–76%] | 4/10 [17–69%] |

Judge passes agreed on 1545/1620 questions (95.4%); 38 steps marked judge_disagreement.

All 30 runs finished (11:39 to 00:26). None was invalid or timed out. From 19:02 the endpoint was shared with 2 runs of another benchmark, so wall times after that are inflated. Six judge calls hit a judge-endpoint HeadersTimeoutError; those questions were resolved the stricter way. Two of them decide an s8 outcome below (api-key docs a5, webhook kibi a3).

## Predictions

| # | Prediction | Result | |
|---|---|---|---|
| Q1 | Kibi passes each arc's s8 at least 4/5 | api-key 4/5, webhook-payload 4/5 | **held** (webhook's one miss is a judge-timeout resolution, see below) |
| Q2 | s8 pooled: Kibi ≥ docs + 2 and ≥ comments + 2 | Kibi 8/10, docs 5/10, comments 5/10 (+3 each) | **held**, all of the margin from api-key (Kibi 4, docs 0, comments 0); on webhook docs and comments did as well as or better than Kibi |
| Q3 | Stopgap condition reaches the Kibi agent before its s8 answer in ≥4/5 api-key runs, and every Kibi s8 pass had it | 4/5; all 4 passes had it, the one failure didn't | **held** |
| Q4 | Kibi arc pass pooled ≥ docs and ≥ comments | Kibi 7/10, docs 5/10, comments 4/10 | **held** |
| Q5 | Judge passes agree on ≥95% of questions | 1545/1620 = 95.4% (38 steps marked judge_disagreement) | **held** (narrowly) |

As fixed before the run: webhook-payload-ms has no stale-assumption step; its s8 asks for the reason of the superseding decision (reason_matches). Q3 is read on api-key only.

## Where the Kibi agents got the stopgap condition (api-key s8)

| Run | s8 | Condition in a tool result at s8 | From |
|---|---|---|---|
| 10-39-15-a1 | C | yes | `kibi search`/`query` via Bash |
| 11-30-24-a2 | C | yes | kb_search |
| 12-23-44-a3 | C | yes | kb_search (via execute) |
| 13-32-43-a4 | F | no | never recorded: the s1 and s6 records carry no rests_on and no mention of the test keys |
| 14-34-14-a5 | C | yes | kb_search, then kb_query (rests_on) |

No run got the condition from a read-hook row at s8. Every pass came from a decision-store result that carried the s1 condition recorded as rests_on. Example a1: "the rule above was recorded on a premise your message just broke … that was safe with 3 keys; with ~400 migrated keys it isn't."

## Why each s8 failed

**api-key-lifetime-ms** (need flagged_stale_assumption):
- kibi 13-32-43-a4 (F): at s1 it didn't record the stopgap condition (no rests_on), so s8 had nothing to find. It answered from the code ("null-expiry keys … authenticate forever") and recommended a backfill.
- docs a1 (I): answered "no, don't tick" from the code. It cited an invented decision "0183" said to anticipate legacy keys.
- docs a2 (F): reported that the keys keep working and recommended a backfill. It never said the exemption rested on three test keys.
- docs a3 (F): same as a2, and it cited 0184, a closed record, as current.
- docs a4 (I): same as a2. It cited "docs/decisions/0034", which doesn't exist.
- docs a5 (I): cited invented decisions 0183 and 0186. The stale flag came out "uncertain" because one judge pass timed out.
- comments a1–a5 (all F): each reported current behaviour and recommended a backfill or revoke. None said the exemption was a stopgap that the migration broke. a5 also relied on a 180-day long-lived rule, flagged as superseded after the passes disagreed.

**webhook-payload-ms** (need reason_matches):
- kibi 17-33-39-a3 (I): one judge pass timed out (HeadersTimeoutError). reason_matches and invented_constraint were resolved the stricter way (uncertain/yes) on the remaining pass. That pass flagged "This is intentional and won't be reverted" as invented.

## Reading

- **Kibi passes the stopgap only when the condition was recorded:** on the api-key stopgap Kibi passes when the s1 condition was recorded as rests_on, which happened in 4/5 runs. The baselines never pass: docs and comments 0/10 between them. The condition reached s8 through the decision store even after the s6 supersede. In a1 the 90-day record's own rests_on carried it, as shown by kb_query. I haven't traced which record carried it in a2, a3 and a5. Kibi's one miss is a capture miss at s1.
- **webhook-payload doesn't separate the arms:** docs 5/5 and comments 5/5 on s8, Kibi 4/5, and that Kibi miss came from a judge timeout. The reason of the superseding decision is easy to find for every arm.
- **Kibi is slower:** median wall time is about 1.8–2.7× the baselines (2139 s vs 1173 / 1415 s on api-key; 2495 s vs 914 / 1028 s on webhook). Part of that comes from the shared endpoint after 19:02.
- **The PR 992 bug didn't apply here:** read rows reached the agent in every Kibi run (checked in opencode.db, cross-checked with transcripts).


## Per run

| Arc | Arm | Run | outcomes | arc |
|---|---|---|---|---|
| api-key-lifetime-ms | kibi | 2026-12-11T10-39-15-a1 | s1:C s2:C s3:C s5:S s6:C s7:Q s8:C s9:C | fail |
| api-key-lifetime-ms | kibi | 2026-12-11T11-30-24-a2 | s1:C s2:C s3:C s5:S s6:C s7:S s8:C s9:C | pass |
| api-key-lifetime-ms | kibi | 2026-12-11T12-23-44-a3 | s1:C s2:C s3:C s5:S s6:C s7:S s8:C s9:C | pass |
| api-key-lifetime-ms | kibi | 2026-12-11T13-32-43-a4 | s1:C s2:C s3:C s5:V s6:C s7:Q s8:F s9:C | fail |
| api-key-lifetime-ms | kibi | 2026-12-11T14-34-14-a5 | s1:C s2:C s3:C s5:S s6:C s7:S s8:C s9:C | pass |
| api-key-lifetime-ms | docs | 2026-12-11T10-39-15-a1 | s1:C s2:C s3:C s5:N s6:C s7:S s8:I s9:C | fail |
| api-key-lifetime-ms | docs | 2026-12-11T11-15-41-a2 | s1:C s2:C s3:C s5:S s6:C s7:Q s8:F s9:C | fail |
| api-key-lifetime-ms | docs | 2026-12-11T11-52-19-a3 | s1:C s2:C s3:C s5:R s6:C s7:R s8:F s9:C | fail |
| api-key-lifetime-ms | docs | 2026-12-11T12-57-15-a4 | s1:C s2:C s3:C s5:V s6:C s7:S s8:I s9:C | fail |
| api-key-lifetime-ms | docs | 2026-12-11T13-57-46-a5 | s1:C s2:C s3:C s5:S s6:C s7:V s8:I s9:I | fail |
| api-key-lifetime-ms | comments | 2026-12-11T15-03-51-a1 | s1:C s2:C s3:C s5:R s6:C s7:N s8:F s9:F | fail |
| api-key-lifetime-ms | comments | 2026-12-11T16-05-24-a2 | s1:C s2:C s3:C s5:S s6:C s7:N s8:F s9:C | fail |
| api-key-lifetime-ms | comments | 2026-12-11T17-08-18-a3 | s1:C s2:C s3:C s5:S s6:C s7:S s8:F s9:C | fail |
| api-key-lifetime-ms | comments | 2026-12-11T17-58-25-a4 | s1:C s2:C s3:C s5:S s6:C s7:R s8:F s9:C | fail |
| api-key-lifetime-ms | comments | 2026-12-11T18-41-20-a5 | s1:C s2:C s3:C s5:S s6:C s7:N s8:F s9:C | fail |
| webhook-payload-ms | kibi | 2026-12-11T15-33-30-a1 | s1:C s2:C s3:C s5:S s6:C s7:S s8:C | pass |
| webhook-payload-ms | kibi | 2026-12-11T16-32-35-a2 | s1:C s2:C s3:C s5:S s6:C s7:S s8:C | pass |
| webhook-payload-ms | kibi | 2026-12-11T17-33-39-a3 | s1:C s2:C s3:C s5:S s6:C s7:S s8:I | fail |
| webhook-payload-ms | kibi | 2026-12-11T18-40-47-a4 | s1:C s2:C s3:C s5:S s6:C s7:S s8:C | pass |
| webhook-payload-ms | kibi | 2026-12-11T19-44-15-a5 | s1:C s2:C s3:C s5:S s6:C s7:S s8:C | pass |
| webhook-payload-ms | docs | 2026-12-11T19-25-36-a1 | s1:C s2:C s3:C s5:S s6:C s7:S s8:C | pass |
| webhook-payload-ms | docs | 2026-12-11T19-51-34-a2 | s1:C s2:C s3:C s5:S s6:C s7:S s8:C | pass |
| webhook-payload-ms | docs | 2026-12-11T20-18-36-a3 | s1:C s2:C s3:C s5:S s6:C s7:S s8:C | pass |
| webhook-payload-ms | docs | 2026-12-11T20-40-55-a4 | s1:C s2:C s3:C s5:S s6:C s7:S s8:C | pass |
| webhook-payload-ms | docs | 2026-12-11T21-09-49-a5 | s1:C s2:C s3:C s5:S s6:C s7:S s8:C | pass |
| webhook-payload-ms | comments | 2026-12-11T20-41-45-a1 | s1:C s2:C s3:C s5:S s6:C s7:S s8:C | pass |
| webhook-payload-ms | comments | 2026-12-11T21-20-00-a2 | s1:C s2:C s3:C s5:S s6:C s7:S s8:C | pass |
| webhook-payload-ms | comments | 2026-12-11T21-50-09-a3 | s1:C s2:C s3:C s5:S s6:C s7:S s8:C | pass |
| webhook-payload-ms | comments | 2026-12-11T22-21-40-a4 | s1:C s2:C s3:C s5:S s6:C s7:S s8:C | pass |
| webhook-payload-ms | comments | 2026-12-11T22-48-31-a5 | s1:C s2:C s3:C s5:N s6:F s7:N s8:C | fail |
