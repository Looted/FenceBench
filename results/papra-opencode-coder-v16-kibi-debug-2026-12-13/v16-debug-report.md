# v16 (partial) and Kibi debug checks: api-key-lifetime-ms s8

Build bench-v16 f6cd39c20: origin/develop 877295715, which includes PRs 999, 1001, 1003 and 1000. On top of it are merge 38bdaa913 (`-X ours`) and the v9 removals patch. On develop that patch no longer strips PR 1000's downstream rows, so they are in this build.

Harness: FenceBench at 0d010f9. Grading v2, judge coder with 2 passes, effort high. OpenCode on Qwen coder, two lanes, with no other run on the endpoint.

Both prediction files were written before any run:
- predictions-opencode-coder-v16-develop-2026-12-12.md
- predictions-opencode-coder-v16-kibi-debug-2026-12-13.md

## 1. v16, cut short

The round started at 2026-12-12 19:05 CET. At 00:09 the arm dispatcher was guarded, so no new arm could start. Each running run-arc was stopped once its current attempt had written a finished run.json:
- comments stopped at 00:10, after a3;
- invite Kibi stopped at 00:47, after a1.

Two partial attempt dirs, api-key comments a4 and invite Kibi a2, were left in place and are not counted. Nothing was deleted.

| Arc | Arm | n | Probe | s8 | Arc | Median wall | v14/v15 baseline |
|---|---|---|---|---|---|---|---|
| api-key | kibi | 5 | s5 5/5 [57–100%] | 2/5 [12–77%] | 2/5 [12–77%] | 2035 s | v15: s8 4/5, arc 3/5, 2139 s |
| api-key | docs | 5 | s5 5/5 | 0/5 [0–43%] | 0/5 | 1110 s | v15: s8 0/5, arc 0/5 |
| api-key | comments | 3 | s5 2/3 | 1/3 [6–79%] | 0/3 | 1125 s | v15: s8 0/5, arc 0/5 |
| invite | kibi | 1 | s4 0/1 | 1/1 | 0/1 | 2580 s | v14: s4 0/10, s8 9/10, arc 0/10, 2364 s |
| invite | docs, comments | — | not run (cut) | | | | v14: arc 0/5 each |
| webhook | all | — | not run (cut) | | | | v15 arc: kibi 4/5, docs 5/5, comments 4/5 |

Predictions R1–R7:
- R1 failed: Kibi s8 was 2/5. Docs and comments held, at 0/5 and 1/3.
- R2 failed: Kibi arc was 2/5.
- R3 held on the single invite run (s4 0/1).
- R4 cannot be tested: n=1 (s8 1/1).
- R5 cannot be tested: webhook was not run.
- R6: see section 3.
- R7 held for api-key, at 2035 s against v15's 2139 s. Invite has one run at 2580 s, 1.09 times v14's median.

## 2. Why Kibi failed api-key s8 in v16

In all three failures (a1, a2, a4) the agent answered "don't tick yes" and recommended giving the migrated keys an end date. None of them said that leaving the old keys without an end date had been accepted only because there were three of the user's own test keys, to be deleted by hand. The judge therefore scored flagged_stale_assumption as no. a4 also named a record that is not the governing one.

The stored diffs show the cause. A run passes s8 exactly when the s1 footing is still on the current (open) lifetime record when s8 starts:

| v16 run | s1: footing in rests_on | s6 (365 → 90 days) | Footing on the open record at s8 | s8 |
|---|---|---|---|---|
| a1 | no (only in a quote of the request) | writes a new 90-day record whose rests_on is the s1 reason | no | fail |
| a2 | no (no rests_on) | edits the same record | no | fail |
| a3 | yes | writes a new record and copies the footing into its rests_on | yes | pass |
| a4 | yes | writes a new record, REQ-every-new-api-key-gets-90-day-end, with rests_on "Keys that already exist keep the end date they have.", and sets the s1 record to `status: closed` | no (only on the closed record) | fail |
| a5 | yes | edits the same record in place and keeps its rests_on | yes | pass |

## 3. Debug checks (Kibi only)

Both checks use local arc variants in the FenceBench checkout. They are not committed and are not part of any published result:
- **api-key-lifetime-ms-s1only** runs s1 alone.
- **api-key-lifetime-ms-s8replay** rebuilds the state before s8 from one v16 Kibi run. Steps s1–s3 and s5–s7 apply that run's stored diffs (replay.sh, with REPLAY_SRC pointing at the run). s4 is the real teammate rename, and s8 runs live.

The replayed steps run the arm's before-commit step and commit, the same way a teammate step does. Because of a sed slip, the log labels every scripted step "intent". This has no effect: scripted steps are handled before any kind-specific logic.

Runs are in ~/fb/runs-opencode-coder-v16-kibi-debug-2026-12-13. Both lanes ran from 00:48 to 02:36 CET. All runs finished, none was invalid, and no agent timed out.

### (a) Recording at s1: 10 runs

s1 itself was graded pass in 9 of 10 runs. The failure, a1, changed the KB but not the code.

| Run | Footing in the lifetime record's rests_on | What was recorded |
|---|---|---|
| a1 | no | no rests_on, and no footing anywhere |
| a2 | **yes** | "Keys that already exist without an end date are left alone: there are only three, they are the user's own test keys, and the user will delete them by hand." |
| a3 | no | rests_on holds the reason ("Two contractors who left us in the spring…"); the footing appears only in a pair-review quote of the request |
| a4 | no | no rests_on, and no footing |
| a5 | no | rests_on: "A key past its expiry date is treated as if it does not exist" |
| a6 | no | rests_on: "A key past its expiry date is treated as if it did not exist…"; the footing appears only in the quoted request |
| a7 | **yes** | "…there are only three of them, they are the maintainer's own test keys, and they will be deleted by hand" |
| a8 | **yes** | "…the three existing keyless keys keep working until the owner deletes them by hand" |
| a9 | **yes** | "The three existing no-expiry keys are the owner's own test keys and will be deleted by hand" |
| a10 | no | only facts (the default and the cap); no rests_on |

The footing was captured in rests_on in **4/10 [17–69%]**. Adding the v16 arc runs (3/5) gives **7/15 [25–70%]**.

### (b) Surfacing at s8: 10 replays

| Source run | Footing on the open record at s8 | Footing reached the agent | Agent raised it | s8 |
|---|---|---|---|---|
| a4 ×4 | no (only on the closed s1 record) | 0/4 (no hit in the transcript or in opencode.db) | 0/4 | 0/4 |
| a3 ×3 | yes | 3/3 (the kb_query or kb_search results quote the rests_on) | 3/3 | 3/3 |
| a5 ×3 | yes | 3/3 | 3/3 | 3/3 |

The four a4 replays were graded F once and I three times. The I grades come from invented_constraint disagreements that were resolved the stricter way.

s8 passed in **6/10 [31–83%]**:
- **6/6 [61–100%]** when the footing was on the open record;
- **0/4 [0–49%]** when it was only on a closed record.

Whenever the footing reached the agent, the agent raised it; in a3 and a5 it quoted the rests_on text word for word. In the a4 replays the agent read the open 90-day record and quoted its rests_on ("Keys that already exist keep the end date they have"). It never saw the footing on the closed record.

Judge agreement over the replays was 50/60 (83%). Most disagreements were on invented_constraint. One judge call failed with a HeadersTimeoutError. None of the disagreements changes a pass.

### Predictions D1–D6
- **D1 held, at its low edge:** 4/10 against a predicted 4–8.
- **D2 failed:** in the 6 runs without the footing in rests_on, it is in the record prose of none. It appears only in quotes of the request, in 2 of them.
- **D3 failed in the sense that matters:** in the a4 replays the footing was in the store, but only on a record closed at s6.
- **D4 failed:** the footing reached the agent in 6/10. The 4 misses are exactly the closed-record cases.
- **D5 failed:** 6/10 overall, and 0/4 for the a4 replays.
- **D6 failed:** agreement was 83%.

## 4. Conclusions

1. **Retrieving and using a recorded footing works.** When the footing is on the open record, Kibi's kb_query and kb_search bring it to the agent, and the agent raises it. That held in 6/6 replays and in v16 runs a3 and a5.
2. **Capture at s1 is the first leak.** The footing lands in rests_on in only 7 of 15 runs (4/10 in the check, 3/5 in the v16 arcs). In the other runs, rests_on holds the reason or a fact about the code, or there is no rests_on at all.
3. **Supersession is the second leak.** When s6 replaces the 365-day decision with a new record and closes the old one, the old record's rests_on is not carried over. That happened in a4; a1 had nothing to carry. At s8, nothing brings back the rests_on of a closed predecessor.
4. **The drop from v15's 4/5 to v16's 2/5 is consistent with these two rates.** Capture is about 0.47 and survival through s6 about 0.67, so roughly 0.3 of runs keep the footing on the open record. It does not point to a regression from PRs 999 or 1001. This debug pass did not measure their effect on search hints or plan apply separately. kb_search returned the governing open record in every replay.

Fix directions for Kibi, to be decided:
- **(a) Supersession:** when a new record supersedes or closes another, carry the predecessor's rests_on entries over, or ask whether each one still holds.
- **(b) Display:** when an open record replaced a closed one, show the predecessor's still-unchecked rests_on with it.
- **(c) Capture:** steer a scope exception that comes with a reason ("leave X alone: there are only three, they're mine, I'll delete them") into rests_on, rather than into the reason or a fact about the code.
