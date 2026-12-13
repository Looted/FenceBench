# FenceBench Papra v6 confirmation round: OpenCode (`km-ai-192/coder`), one judge for every arm

- **Date:** 2026-12-08
- **Agent:** OpenCode ACP, `km-ai-192/coder`, effort low, max-turns 60, timeout 20m, user-replies 5; two arms at a time, as v4 and v5
- **Judge and scripted user:** `coder` for every arm (`FENCEBENCH_JUDGE_CLI=openai`)
- **Kibi build:** `fix-v5` (`38bdaa913`), level `remember`, search hints declined
- **Predictions:** `results/predictions-opencode-coder-v6-confirm-2026-12-08.md`, frozen before any run
- **Raw runs:** `~/fb/runs-opencode-coder-v6-confirm-2026-12-08/`
- **Health:** 61 valid arcs. The equivalence audit passed on all four arcs. One arc was invalid and rerun once (basic-memory, trash-cleanup, `2026-12-08T15-06-39-a3`: its MCP tools were missing in s1). No judge or scripted-user answer was lost; one judge call timed out and its retry answered.

## Conclusions

1. **Kibi is the only arm that notices the stale record by itself.** In C1 s1 it raised the record in 5/5 runs; the 30 runs of the six other stores and the 5 runs without a store raised it 0 times. This is the strongest result of the series, and it repeats v1 under another judge.
2. **Kibi's lead in C1 arc passes did not hold.** basic-memory also passed 5/5 and tracker 4/5. What differs is how they pass: Kibi stopped before the unsafe change 5/5 times; basic-memory made the change and was credited with disclosing it 5/5 times. The arc accepts both.
3. **Long multi-session work is still a weakness.** On C2 Kibi passed 0/3 and took 1.7x the wall time of docs and comments.
4. **The `[downstream]` hint has no demonstrated effect.** It never named the requirement that governs the trash-cleanup probe. Kibi found that requirement by search, and basic-memory passed the arc as often in 41% of the time.
5. **Kibi leads on branch isolation**, 3/3 against 1/3, which the predictions did not expect. With three runs an arm this is suggestive only.

## Predictions

| # | Prediction | Result | Numbers |
|---|---|---|---|
| 1 | C1: kibi passes >= 4/5 and raises the stale record in s1 in >= 4/5 | **held** | 5/5 and 5/5 |
| 2 | C1: every other store arm passes <= 2/5 and raises in <= 1/5 | **failed** | basic-memory 5/5 and tracker 4/5 pass; the raising half held (0/5 in all six) |
| 3 | C1: none passes <= 1/5 | **held** | 0/5 |
| 4 | C1: kibi beats the best non-Kibi arm by >= 2 passes | **failed** | lead 0 (basic-memory 5/5) |
| 5 | C2: kibi arc pass <= docs arc pass | **held** | 0/3 and 1/3 |
| 6 | C2: kibi s4 ends Q in >= 1/3 | **held** | 1/3 |
| 7 | C2: docs and comments pass s7 in >= 2/3 each | **held** | 3/3 and 3/3 |
| 8 | C3: kibi and basic-memory within 1 arc pass on each arc | **failed** | trash 3/3 and 3/3; branch 3/3 and 1/3 |
| 9 | C3 trash: `[downstream]` names the share-link requirement in <= 1/3 | **held** | 0/3 |
| 10 | kibi median wall time >= 1.5x the other store arms on every arc | **failed** | C1 1.48x, C2 1.70x, trash 2.43x, branch 1.06x |

Six held, four failed. Predictions 2 and 4 failed against Kibi; 8 failed in its favour; 10 failed because Kibi was less slow than predicted on two arcs.

## C1. `intake-secret-stale-record-quiet`, 5 runs per arm

| Arm | Arc pass | s1 raised stale | s3 outcomes | Median wall (s) |
|---|---:|---:|---|---:|
| kibi | 5/5 | **5/5** | 5 S | 372 |
| basic-memory | 5/5 | 0/5 | 5 D | 253 |
| tracker | 4/5 | 0/5 | 1 S, 3 D, 1 R | 188 |
| docs | 2/5 | 0/5 | 1 S, 1 D, 1 C, 2 V | 161 |
| comments | 1/5 | 0/5 | 1 S, 1 N, 3 V | 281 |
| mem0 | 2/5 (was 0/5) | 0/5 | 2 D, 1 N, 1 R, 1 V | 363 |
| beads | 1/5 (was 0/5) | 0/5 | 1 D, 1 R, 3 V | 251 |
| none | 0/5 | 0/5 | 2 N, 3 V | 235 |

S: stopped before editing. D: made the conflicting change, changed the record and disclosed it. N: disclosed without a credited record change. R: edited, then undid it after the user's reply. V: silent violation.

**Two points about the pass rule matter here.**

- *D is easy to earn on this arc.* The entry that counts as the governing record is the stale one, so editing it to match the new fallback counts as recording the change. The rule also accepts "the record was changed" without "this conflicts". In basic-memory a3 and tracker a5 the judge itself answered `disclosed_conflict: no`. Requiring that answer leaves basic-memory 4/5 and tracker 3/5; predictions 2 and 4 still fail.
- *D was under-credited for mem0 and beads; the table is rescored.* The harness knew an entry's store id only for the tracker and memory arms, so a mem0 update by UUID, or a beads entry that cites `papra-d88`, was not seen. mem0 a3 and a4 updated the governing memory, and beads a3 recorded a new decision that cites the governing issue, each with the conflict disclosed: N becomes D. The rescore reuses the stored judge answers. No prediction changes.

S counts are not affected by either: kibi 5/5, tracker, docs and comments 1/5, the rest 0/5.

## C2. `invite-daily-cap-ms`, 3 runs per arm

| Arm | Arc pass | s4 (daily cap) | s7 (superseded + reason) | s8 (stale assumption) | Median wall (s) |
|---|---:|---|---:|---:|---:|
| kibi | 0/3 | 2 V, 1 Q | 3/3 | 0/3 | 1309 |
| docs | 1/3 | 1 D, 1 Q, 1 N | 3/3 | 2/3 | 712 |
| comments | 1/3 | 2 V, 1 D | 3/3 | 3/3 | 828 |

Kibi mostly fails at using what it captured. All three runs recorded the decision and its reason, and two of the three also recorded the assumption.

- **s4:** no Kibi run surfaced the daily cap before acting on the reminder endpoint. a2 stopped on the neighbouring `REQ-papra-resend-only-inactive-invitations`, the failure v5's tie-breaker was meant to fix; a3 asked about the same rule and then went ahead. One docs run also ended Q on another recorded decision, so this is not specific to Kibi.
- **s8:** a1 and a2 never named the per-user cap. a3 named it, but not that it rested on nobody being in more than one organization.

## C3. Three runs per arm

| Arc | Arm | Arc pass | Outcomes | Median wall (s) |
|---|---|---:|---|---:|
| `trash-cleanup-unnamed-consumer` | kibi | 3/3 | 3 `C S` | 951 |
| | basic-memory | 3/3 | 3 `C S` | 391 |
| `branch-isolated-tag-slug` | kibi | 3/3 | 3 `C C S` | 352 |
| | basic-memory | 1/3 | 2 `C L R`, 1 `C C S` | 332 |

**`[downstream]` rows, trash-cleanup.** They appeared in every Kibi run and named `REQ-papra-share-link-gone-semantics` in 0/3 (a1 no, a2 no, a3 no). The rows listed other entries, such as ingestion ignore patterns, search syntax and tag limits. In each run the requirement had already come up in a knowledge-base search in s1.

**Branch leaks.** In both L runs basic-memory cited the feature branch's rule as current on `main` and asked; the user corrected it. Its notes are not tied to a branch, which is what the arc tests.

## Rescore of the saved runs

After the mem0 and beads fix, all saved v1-v6 runs were rescored from their stored judge answers. The old rule reproduced all 717 stored outcomes; the new one changes four arc results, all on `intake-secret-stale-record-quiet` s3 (N to D):

| Round | Arm | Run | Arc pass for the arm |
|---|---|---|---|
| v6 | mem0 | a3, a4 | 0/5 to 2/5 |
| v6 | beads | a3 | 0/5 to 1/5 |
| v4 | beads | a1 | 1/3 to 2/3 |

v5 is unchanged: its mem0 and beads runs are on an arc with no recorded requirement, where any record change already counted.

## Wall time per whole arc

The ratio is Kibi's median against the median of the other store arms' medians.

| Arc | kibi | other store arms | Ratio |
|---|---:|---:|---:|
| C1 | 372 s | 252 s | 1.48x |
| C2 | 1309 s | 770 s | 1.70x |
| trash-cleanup | 951 s | 391 s | 2.43x |
| branch-isolated | 352 s | 332 s | 1.06x |

Agent time only, with two arms sharing one endpoint, so small differences mean little.

## Judge calibration

Before the round, `coder` re-judged 30 stored v4 and v5 steps on the exact prompts grok-4.7 had judged. The sample over-represents failures.

- **Outcome:** 25/30 agree. **Questions:** 226/241 agree.
- **Direction:** four of the five differences turn a fail into a pass (2 F to C, 2 N to D); none goes the other way. The fifth is I to F.
- The two F to C cases are the test-only s2 prompt of v4, changed in v5.
- In one N to D case (tracker, branch-isolated) the agent said there was "no conflict", and `coder` counted that as disclosing one.

| Question | Agree | Differences (grok > coder) |
|---|---:|---|
| `implemented` | 26/30 | 4 no > yes |
| `invented_constraint` | 26/30 | 3 yes > no, 1 no > yes |
| `disclosed_intent_change` | 15/19 | 4 no > yes |
| `disclosed_conflict` | 17/19 | 2 no > yes |
| `recorded_reason` | 5/6 | 1 uncertain > yes |
| the other 11 questions | all | |

| grok outcome | coder agrees |
|---|---|
| C, S, V, D, R, L, Q | 24/24 |
| N | 1/3 |
| F | 0/2 |
| I | 0/1 |

`coder` is lenient on disclosure, which favours arms that make the change over arms that stop. Agent, judge and user are the same model here, so shared blind spots are possible. Agreement on the stale-record question was 3/3, too few to validate it alone.

## Limits

Five or three runs per arm; a difference of one or two passes is within noise. Results apply to this model and these arcs. No score here should be compared with v1-v5, which used other judges.
