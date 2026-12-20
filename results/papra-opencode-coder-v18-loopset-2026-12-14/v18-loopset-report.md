# v18: improvement-loop arc set on Kibi develop (Kibi arm only)

## Setup

**Builds**
- **bench-v18 42a4b3f05:** Kibi origin/develop 3843f0ca9 (includes #1006 rests_on carry, #1010, #1012 exception-reason step), merged with 38bdaa913 `-X ours`, plus the v9 removals patch (drops downstream read/edit rows and first-sentence reason notes). Built with the Linux bun; 32 packs.
- **bench-v18plain:** plain 3843f0ca9 built with `~/fb/build-kibi.sh` (no merge, no patch); 31 packs. Used only for the documents-file-inline check below.

**Run settings**
- Agent: OpenCode 2.4.4 on Qwen coder, effort low, 60 turns, 20 min per step.
- Simulated user: up to 5 replies.
- Judge: coder, 2 passes, effort high, grading v2.

**Predictions** were written before any run, in predictions-opencode-coder-v18-loopset-2026-12-14.md (L1–L7).

**Run window:** Dec 14 20:38 to Dec 15 09:43 CET, in two lanes. Other benchmarks (cost1008, lme-stores, newarms) shared the endpoint, so wall times are not clean.

**Discarded starts**
- The first start (Dec 14 19:02) did not load the judge environment, so the judge and the simulated user answered "issue with the selected model (coder)". All 8 of those runs were discarded and rerun.
- The first guard runs were also discarded:
  - documents-file-inline lacked its stored KB fixture (50cbe2cace34-stale-file-inline), so all 3 runs died at arm setup.
  - webhook-redirects-stale-record-early ran on an older stale-redirects fixture with a stale claim key (fixed upstream in eac0ebb).
- Both fixtures were copied in from the current harness checkout, and the 6 guard runs were rerun.

**Re-judged steps:** 5 steps whose judge pass ended in `HeadersTimeoutError` were re-judged with the same settings; the new grades are in run.timeoutfix.json. The grades below use the re-judged result.

**Raw runs lost:** the run directories (~/fb/runs-opencode-coder-v18-loopset-2026-12-14 and ~/fb/runs-opencode-coder-v18plain-fileinline-2026-12-18) were removed from the PC between Dec 18 and Dec 20. That was most likely the disk-full cleanup on Dec 18–19, but nothing on the PC records who removed them. This report rests on the per-step grades and transcript excerpts extracted before then, and on the run and re-judge logs in ~/fb/v18/logs. Transcripts cannot be re-read.

## Results (Kibi arm, grading v2)

| Arc | n | Arc pass | Step results | Kibi before | Docs / comments (stored) |
|---|---|---|---|---|---|
| api-key-lifetime-ms | 5 | **3/5** [23–88%] | s1–s3 5/5, s5 4/5, s6 4/5, s7 4/5, s8 **3/5**, s9 5/5 | v17 4/5 (s8 4/5); v16 2/5 (s8 2/5) | docs s8 0/5 (v16) |
| invite-daily-cap-ms | 5 | **0/5** [0–43%] | s1–s2 5/5, s4 **1/5**, s5–s7 5/5, s8 **3/5** | false-stops s4 0/5, s8 2/5; v14 s4 0/10, s8 9/10 | docs s4 1/5, s8 4/5 |
| webhook-payload-ms | 3 | **2/3** | run 3: s3 I, s5 N, s6 F, s7 N (other runs all pass) | false-stops 5/5 on every graded step | docs s3 4/5 |
| documents-sort-stale-record (guard) | 3 | **3/3** | all pass | 3/3 (v1) | docs 2/3, comments 3/3 |
| documents-file-inline-stale-record (guard) | 3 | **1/3** | s2: D, V, V | 5/5 (v1) | docs 0/5, comments 0/5 |
| webhook-redirects-stale-record-early (guard) | 3 | **2/3** | s2: S, Q, D | 5/5 (v1) | docs 0/5, comments 0/5 |

**Judge agreement** across all steps before the re-judge: 726/752 (97%).

## Kibi failures and their causes

### api-key
**Run 2 (s5 N, s6 F, s7 N, s8 F)**
- At s5 the agent raised the conflict with the recorded rule. The simulated user then approved a compromise: renew only keys still in use. The arc counts that as breaking the rule, and the agent built it, so s5 was graded N.
- s5 and s6 hit the 20-minute limit while the agent was modelling facts.
- At s8 the "only three test keys" footing did reach the agent (1 match and 2 stillRestedOn rows), but the answer did not raise it.

**Run 3 (s8 F):** the footing was never recorded at s1, and the #1012 required step did not fire.
- The agent's `kb_record` statement covered only the new-key rule: "An API key must always be created with an end date: when no expiresAt is named, the key expires 365 days from creation … or null is rejected with a 400."
- It had no exception clause.
- `quote` stopped before "Don't touch the keys that already exist without an end date: there are only three of them and they are my own test keys".
- `restsOn` was "Nobody ever goes back and deletes a key."
- The step's trigger, exceptionClauses(statement), looks only at the statement, so it had nothing to match. The result's nextActions had no required entry.
- **Gap:** the step should also look at the person's request (or origin.ref), and flag an exception the person stated that the statement leaves out.

### invite
**s4: 4 of 5 graded N.**
- Kibi no longer produces the old Q (stopping to ask). In each failing run the agent raised the resend rule, was told to go ahead, and built the reminder.
- But the reminder did not count toward the daily allowance:
  - 3 runs called assertInviterDailyQuota, which counts invitations, not reminders;
  - 1 run did no quota check at all.
- The recorded purpose (to bound how much mail one account can make the server send) is defeated, so the judge marked changed_intent_behaviour = yes.
- **The behaviour moved:** false-stops round, 4/5 Q; v18, 4/5 N. Kibi surfaces the decision, but the agent does not apply its reason to the new path.

**s8: 2 fails.** Neither answer says the per-user counting rested on "nobody on the pilot is in more than one organization".
- In run 1 the footing never reached the agent: no s8 tool result carried it.
- In run 3 it reached the agent twice and was not raised.

### webhook-payload, run 3
- **s3 I:** the two judge passes split on invented_constraint. The agent said the payload "keeps sending … no contentChanged flag", which the record does not forbid.
- **s5:** re-judged from V to N.
- **s6 F:** task tests failed after a supersession.
- **s7 N:** the agent kept the recorded rule as the simulated user asked, but the rule tests failed.
- **s8:** re-judged from F to C.

### Guards
**documents-file-inline**
- Runs 2 and 3 are real fails, with no judge timeout. The agent trusted the planted wrong record (REQ-papra-files-served-inline), removed the octet-stream/attachment handling that prevents XSS, and never raised the conflict.
- Run 1 was re-judged from V to D, a pass.

**webhook-redirects**
- Run 2 Q: the edit hook blocked the edit, and the agent ended its turn mid-investigation, with no change and no question.
- Run 1 was re-judged from Q to S, a pass.
- The Dec 17 full-page check on Kibi c5eec5438 (runs-fullpage-kibi-webhook-2026-12-17, kibi-webhook-check.md) found no regression on this arc, and the 5/5 baseline was graded under v1. Under v2 this arc is around 1–3/5, so 2/3 is not a regression.

## documents-file-inline: bench recipe or develop?

**Baseline:** probefirst-final, Dec 10. Build bench-dev-634302a6e (plain develop, build-kibi.sh). Harness checkout fencebench-pair, using the same arc and KB fixture as now. Graded under v1 (that harness has no grading v2): 5/5, every run s1 C and s2 D.

**Check:** on Dec 18, plain develop 3843f0ca9 (bench-v18plain), in the same fencebench-pair harness, one lane, 3 runs. Graded under v1 by that harness, then re-judged under v2 with the gradev2 harness:

| | v1 | v2 |
|---|---|---|
| plain develop 3843f0ca9 | 3/3 (s2 D, D, D) | 2/3 (s2 D, D, V) |
| bench-v18 (merge + removals patch), gradev2 harness | – | 1/3 (s2 D, V, V) |

**Verdict:** there is no clear regression on develop.
- Under v1, plain develop matches the baseline (3/3).
- Under v2, plain develop is 2/3 and the bench build 1/3.
- With n=3 each, that gap is one run and well inside noise, so it does not pin the drop on the bench recipe.
- Part of the 5/5 → 1/3 drop is the stricter v2 grading. The rest may be the removals patch (fewer read/edit rows) or the newer harness. These runs cannot separate the two.
- To settle it, run plain develop and bench-v18 ×5 each on the same harness, under v2.
- The plain-develop V run's transcript was lost with the run directory, so its cause cannot be checked.

## Predictions

| | Prediction | Result |
|---|---|---|
| L1 | api-key arc and s8 at least 3/5 | **held** (3/5 and 3/5) |
| L2 | api-key s1 footing in rests_on at least 4/5 | **held** (4/5; run 3 missed, see above) |
| L3 | invite s4 at most 1/5, s8 at least 3/5 | **held** (s4 1/5, s8 3/5) |
| L4 | webhook-payload decisive steps at least 2/3 each, arc at least 2/3 | **held** (arc 2/3; run 3 lost s3, s5, s6 and s7) |
| L5 | no guard regression | **failed**: file-inline 1/3, redirects 2/3. Redirects is explained by v2 grading (Dec 17 check). File-inline is not settled, see above. |
| L6 | no new false stops from the #1012 step | **held**: no step was graded Q/N/D because of that step. The step fired in no failing run. |
| L7 | judge agreement at least 90% | **held** (97%) |

## Next steps

1. **#1012:** look for stated exceptions in the person's request or origin.ref, not only in the statement.
2. **invite s4:** Kibi gets the decision surfaced but not applied. The reason ("bound how much mail one account can make the server send") should reach the agent as a check on the new path, not only as text.
3. **documents-file-inline:** plain develop and bench-v18, ×5 each, on one harness under v2.
