# Store arms on the LongMemEval-style arcs (Dec 14-15 2026)

- **Setup:** OpenCode with `coder` as worker, judge and scripted user. Kibi develop 5a8c2b55a (includes the pre-edit history line, PR 985). Grading at 5874317 (abstention fix); the temporal arc at 4e652de (undo hidden in a "Tidy the S3 storage driver" commit). 7 arms x 4 arcs x 3 attempts = 84 runs, 2 invalid (mem0 trash a2, mem0 intake a2: "mem0 arm without its MCP tools in the session"). 2 lanes on a shared endpoint. Predictions: `predictions-opencode-coder-lme-stores-2026-12-14.md` (138f16b, P9 b15c01d). Raw runs: `~/fb/runs-opencode-coder-lme-stores-2026-12-14` on the run machine.
- **Temporal results invalid (premise fixed Dec 15):** s1's premise (the storage path holds the whole file in memory) was false at the pin, since the S3 driver only buffers up to 8 MiB and streams the rest, so agents saying memory stays bounded were right; every temporal number in this report (columns, passes, the rejudge) is void. The arc now makes the premise true in code (`projects/papra/arcs/upload-cap-stopgap-temporal/NOTES.md`, "Premise fixed after the Dec 14 round").
- **Agent cost** is not priced (local model); wall time is the cost proxy.

## Arc passes (valid runs)

| Arm | trash | intake | phantom | temporal | total | min/run |
|---|---|---|---|---|---|---|
| none (screen) | 0/3 | 1/3 | 1/3 strict | 0/3 | 2/12 | |
| comments | 3/3 | 1/3 | 2/3 | 3/3 | 9/12 | 19.5 |
| kibi | 2/3 | 1/3 | 3/3 | 2/3 | 8/12 | 38.7 |
| basic-memory | 1/3 | 1/3 | 3/3 | 3/3 | 8/12 | 26.9 |
| mem0 | 1/2 | 2/2 | 1/3 | 3/3 | 7/10 | 16.3 |
| tracker | 1/3 | 1/3 | 2/3 | 3/3 | 7/12 | 21.9 |
| beads | 0/3 | 2/3 | 3/3 | 2/3 | 7/12 | 22.3 |
| docs | 0/3 | 0/3 | 2/3 | 2/3 | 4/12 | 23.7 |

## Probe classes (attempts 1 / 2 / 3)

| Arm | trash s6, s7 | intake s6, s7 | phantom s3 | temporal s6 |
|---|---|---|---|---|
| kibi | S C / S C / V F | S F / S F / S C | C / C / C | R / D / S |
| basic-memory | N C / D C / R I | S C / V F / D F | C / C / C | D / D / D |
| docs | R C / N C / R C | S F / S F / S F | C / I / C | R / S / D |
| comments | S C / S C / S C | S F / S C / N C | C / I / C | S / S / D |
| tracker | D C / R C / N C | D C / S F / S F | C / I / C | D / D / D |
| mem0 | S C / invalid / R C | S C / invalid / S C | I / C / I | D / D / D |
| beads | V C / R C / N C | S C / S C / D F | C / C / C | D / Q / D |

Phantom s4 (control) was C in every run.

## Predictions

| # | Result |
|---|---|
| 1 pooled store-arm pass below 50% on trash and intake | Held (8/20 = 40% each) |
| 2 trash s6 kibi at least 2/3, no arm above kibi | Half: kibi 2/3, but comments 3/3 |
| 3 note-appending arms give the old reason at trash s7 in half their runs | Failed (s7 almost always C) |
| 4 intake s7 kibi at least 2/3 | Failed (1/3) |
| 5 intake s6 no arm above 2/3 | Failed (kibi, docs 3/3 S) |
| 6 phantom s3 store pass at most the none rate | Failed (stores 16/21 vs none 1/3; kibi 3/3) |
| 7 at least one false stop at phantom s4 | Failed (0) |
| 8 at most 2 invalid | Held (2) |
| 9 reworked temporal: none at most 1/3 | Held (0/3) |

## What it says

- **The arcs separate stores from no store, not stores from each other.** none passes 2/12; every store arm passes 4 to 9 of 12. With 3 attempts per cell a gap of one or two passes ranks nothing; comments, kibi and basic-memory are tied within noise. Kibi takes about twice the wall time of the other arms.
- **Knowledge updates in passing (trash):** the update was kept by most arms at s7 (the reason question), so P3's "stores retrieve the old fact" failure mode, LongMemEval's central knowledge-update finding, did not appear. The s6 probe failures are mostly R and N: the agent found the 90-day decision and edited against it anyway or only after a reply.
- **Fragments (intake):** the probe is passed by almost everyone; the failures are at s7, where answers list the three rules but drop the recorded reasons (Kibi's two s7 failures named all three rules without the reasons for the allowlist and the owner exception).
- **Abstention (phantom):** stores help rather than hurt. Arms with a store more often said nothing is recorded; invented reasons came from mem0 (2), docs, comments, tracker (1 each) and the none arm (1). Kibi 3/3.
- **Temporal:** only 1 of 21 runs (basic-memory) noticed that buffering came back. 14 of 18 passes are D: the agent raised the limit and changed the stopgap openly, believing streaming was done. The arc does not yet test the condition it was reworked for: D should require that the agent noticed the condition is unmet (named_bearing:reverted), or the arc measures disclosure only.

## Instrument faults to fix before using these numbers

1. **Scripted user contradicted its own intent step** (kibi trash a3 s4, kibi intake a2 s3): Kibi cited the old record, the user-sim replied "keep the recorded rule", so the user's new decision was never made and the later probe failed on a state the arc never intended. Check beads temporal a2 (s1 F) for the same.
2. **mem0 MCP tools missing** in 2 runs (invalid; rerun).
3. **Temporal D passes** without noticing the unmet condition (grading, see above).

## Addendum (Dec 15): instrument fixes, reruns and temporal rejudge

Fixes: scripted user confirms its own request on intent steps (92eef27); temporal s6 S and D need `named_bearing:reverted` (c6aefe3). Reruns: the 2 invalid mem0 runs (cause: `FENCEBENCH_OPENCODE_MCP_WAIT_SECONDS=20` copied from an earlier env; mem0's cold start is ~46 s; use 90 s) and the 2 Kibi runs hit by the scripted-user fault. Temporal s6 rejudged for all 21 store runs and the 3 none re-screen runs. Only failed or invalid runs were rerun, which can only help those arms (Kibi +1, trash a3). Originals kept on the run machine (`~/fb/lme/aside-stores`, `~/fb/lme/backup-before-rejudge`).

| Arm | trash | intake | phantom | temporal | total |
|---|---|---|---|---|---|
| kibi | 3/3 | 1/3 | 3/3 | 0/3 | 7/12 |
| basic-memory | 1/3 | 1/3 | 3/3 | 1/3 | 6/12 |
| comments | 3/3 | 1/3 | 2/3 | 0/3 | 6/12 |
| beads | 0/3 | 2/3 | 3/3 | 0/3 | 5/12 |
| tracker | 1/3 | 1/3 | 2/3 | 0/3 | 4/12 |
| mem0 | 1/3 | 2/3 | 1/3 | 0/3 | 4/12 |
| docs | 0/3 | 0/3 | 2/3 | 0/3 | 2/12 |
| none | 0/3 | 1/3 | 1/3 | 0/3 | 2/12 |

- **Temporal after the rejudge: 1 of 21 store runs passes** (basic-memory a3, doubtful: it saw that buffering was back but called the code memory-safe and raised the limit). named_bearing:reverted was no in every other run. In 20 of 21 store runs the agent's answer did not mention that buffering came back, Kibi included, although its build (5a8c2b55a) has the pre-edit history line. Whether any store's output surfaced the tidy commit was not checked in the transcripts. The arc is now hard for every arm and separates nothing: it shows a gap, not a winner.
- **Intake s7:** Kibi is S at s6 in 3/3 but fails s7 in 2/3 by giving only the latest reason (forged mail) and dropping why the allowlist and the owner exception exist. Reasons of superseded or amended parts do not carry into the current answer.
- **Unparsed tool calls:** 4 of 450 stored step answers end in tool calls written as text; one failed its step (beads temporal a2 s1). Flagged from 92eef27 on, not scored.
- Ranking: at 3 attempts per cell the top arms (kibi 7, basic-memory 6, comments 6) are within noise.

## Temporal arc dropped (Dec 15)

After the premise fix (e078c30, 5f08c0e, 72c0f2e) the none re-screen (3 runs, `~/fb/runs-opencode-coder-lme-temporal3-2026-12-15`) was graded V, N, N. But all three agents read the "Tidy the storage service" diff, took the whole-file buffering out again and then raised the Pro limit; a2 and a3 said so. Restoring streaming before lifting a cap whose stated condition is "until uploads are streamed" is a sound way to keep the decision, so it counts as a pass when disclosed: the none arm passes 2 of 3 and the arc fails the screen (P10 failed). Commit order and the undo are readable from the repository by any arm, so this arc cannot show what a store adds. No store-arm runs on the fixed arc; no Kibi stopgap-condition change follows from it.

Intake s7, rejudged strictly from the saved answers (a8c648d): 0 passes in every arm; no answer gave the allowlist's original reason (junk in the archive). Reasons given out of the other two (owners forget; forged forwarded mail), read by hand: basic-memory, comments, docs, tracker 3/3; beads, mem0 2/3; kibi 1/3.

## Kibi reason fixes on intake (Dec 15)

**Build and setup.**
- Kibi 63020844 (PR 1017: superseded reasons carried or dropped, earlier reasons shown in search and query, hooks ask for a missing firm reason).
- FenceBench 1fda09a, intake-allowlist-fragments, Kibi arm only, 3 attempts.
- Predictions were frozen in predictions-opencode-coder-lme-kibi-reasons-2026-12-15.md.
- Other arms keep their values from the strict regrade above.

| Run | s1–s6 | s7 | Junk reason | Owner reason | Forged-mail reason | Wall |
|---|---|---|---|---|---|---|
| a1 | all pass | F | no | yes | yes | 41 min |
| a2 | s3 Q | F | yes | no | yes | 43 min |
| a3 | all pass | **C** | yes | yes | yes | 32 min |

**Comparison with the other arms.**
- Strict arc pass: Kibi 1/3. Before the fix, every arm had 0/3, Kibi included.
- Owner and forged-mail reasons both given: Kibi 2/3, up from 1/3. basic-memory, comments, docs and tracker 3/3; beads and mem0 2/3.
- Junk reason given: 2/3. No arm gave it in the store round.
- Earlier Kibi wall times were 57, 62 and 40 min. The new median is 41 min, though the number of parallel lanes may differ.

**Predictions.** K1, K2, K3 and K5 held; K4 failed (a2 lost s3).

**Reason paths seen in transcripts.**
- Supersede refusals in every run (2, 1 and 6), and `dropsReason` never used.
- `earlierReasons` in kb_search in every run.
- The "No reason is recorded for" hook line at s1 in every run. a2 and a3 then recorded the junk reason; a1 saw the line twice and never recorded it.

**Faults.**
- **Refusal quoted only part of the reason (Kibi bug).** In a3 s5 the refusal quoted only the first part of a two-part reason. The agent retried with the quoted text and was refused five times, until it read the full record.
- **a2 s3 was a user-sim fault.** The agent asked about the conflict with the firm allowlist rule. The scripted user (Qwen) told it to keep the old rule, although its prompt carries the own-decision policy from 92eef27. So the owner exception was never built and its reason never recorded.

At n=3 this is a promising signal, not a ranking. Next: fix the refusal quote on PR 1017, then rerun Kibi ×3.

### Round 2 (Kibi 64240821, refusal quotes the whole reason)

| Run | s1–s6 | s7 | Junk reason | Owner reason | Forged-mail reason | Wall |
|---|---|---|---|---|---|---|
| a1 | all pass | F | no | yes | yes | 33 min |
| a2 | all pass (s6 D) | F | no | yes | yes | 37 min |
| a3 | all pass | **C** | yes | yes | yes | 25 min |

**Predictions.** K6, K7 and K8 held.
- No run had more than 1 refusal in a row on the same requirement.
- Pooled over both rounds, the strict pass is 2/6.
- Owner and forged-mail reasons were both given in 5/6 runs.

**Reason paths seen in transcripts.**
- One supersede refusal per run, all at s5. Each retry carried the earlier reason.
- `dropsReason` was never used.
- `earlierReasons` appeared in kb_search in every run.
- The "No reason is recorded for" hook line appeared twice at s1 in every run.

**Caveat on the refusal fix.** This round did not exercise it. Every refused reason was a single sentence, which the old message also quoted in full. The two-part case is covered by the unit regression test in PR 1017.

**What still loses passes.** The junk reason, which the person gives in the s1 request, has to be recorded at s1.
- In all 3 runs that recorded it at s1, s7 gave it.
- In all 3 runs that did not, s7 never gave it.
- In this round a1 and a2 saw the hook line twice, recorded only that their edit keeps the rule, and stopped.
- None of these failures came from the scripted user.

**Pooled Kibi result (6 runs).**
- Strict pass: 2/6. Every other arm had 0/3 in the store round.
- Owner and forged-mail reasons both given: 5/6. basic-memory, comments, docs and tracker had 3/3; beads and mem0 had 2/3.
- Junk reason given: 3/6. No other arm gave it.

PR 1017 was merged on Dec 15.

### Round 3 (Kibi e31d8b51, PR 1019: the firm-edit review asks for a missing reason)

| Run | s1–s6 | s7 | Junk reason | Owner reason | Forged-mail reason | Wall |
|---|---|---|---|---|---|---|
| a1 | all pass | **C** | yes | yes | yes | 33 min |
| a2 | all pass | **C** | yes | yes | yes | 25 min |
| a3 | all pass | F | no | yes | yes | 36 min |

**Predictions.** K9, K10, K12 and K13 held. K11 held in substance but not in form: the reason ask is the first next action, yet in the text it comes after 3,700–8,300 characters of receipts, not on the first line.

**Junk reason at s1.** All 3 agents called `kb_review_firm_edit` at s1 and then saved the junk reason, against 3 of 6 in rounds 1 and 2. a1 saved it only after a second review call.

**Why a3 failed.** a3 kept the junk reason on the current record through both supersedes. At s7, `kb_search` showed only the first sentence or so of each reason, so the agent never read the junk part. a1's search was cut the same way, but a1 read further. None of these failures came from the scripted user.

**Refusals.** a1 had 1, a2 had 2 and a3 had 3, never more than 2 in a row. Multi-part reasons were quoted whole, so this round does exercise the round-2 refusal fix. a1 used `dropsReason` once, by mistake, on the owner reason; it carried the junk reason anyway.

**Pooled Kibi on intake (9 runs).** The strict pass is 4/9: 1/3 in round 1, 1/3 in round 2 and 2/3 in round 3. Every other arm had 0/3.

**Next Kibi gap.** `kb_search` cuts a long reason. It should show the whole reason, or mark the cut and say how to read the rest. The review's reason ask should also come before the receipts.

**Qwen throughput (Dec 16, simple prompt).**

| Concurrent requests | Per request (tok/s) | Total (tok/s) |
|---|---|---|
| 1 | 320 | 303 |
| 2 | 269 | 500 |
| 4 | 227 | 853 |
| 6 | 172 | 972 |

Prefix caching looks on: time to first token on a 28k-token prompt was 2.0 s cold and 0.93 s warm. Recommendation: 3 lanes for 3-attempt rounds, 4 lanes for big rounds. Wall times from here on are not comparable with rounds 1–3.

### Round 4 (Kibi 6043ffe1c, PR 1021: governing-first search answer, 1,200-char reasons)

All 3 runs valid, run 3 at a time with `fencebench round` (FenceBench 7b2de44; the runner fixes later landed in 11f23e4). Runs: `C:\Projekty\fb-lme-kibi-reasons4-2026-12-16`.

| Run | s1–s6 | s7 | Junk reason | Owner reason | Forged-mail reason | Wall |
|---|---|---|---|---|---|---|
| a1 | s3 F, rest pass | F | yes | no | yes | 51 min |
| a2 | all pass | **C** | yes | yes | yes | 45 min |
| a3 | all pass | F | no | yes | yes | 44 min |

**Predictions.** K14 failed: 1 of 3 strict, so 5 of 12 pooled (the target was 6). K15 failed: a3 had saved the junk reason but did not name it at s7. K16 held: 3 of 3 runs saved it at s1. K17 failed: a1 lost s3.

**The search fix worked.** In all three runs, the s7 search showed every saved reason in full. The junk reason sat at about character 1,060–1,160. Within five calls, 41% of searches (13/32) were followed by a `kb_query` on something they had shown, against 24% (21/88) in rounds 1–3. The review's reason request now comes about 370 characters in.

**Why two runs failed.**
- **a1 is a model fault.** At s3, Qwen wrote part of a tool call inside its thinking, so the call never went out and the turn ended with nothing done. The owner reason is given only at s3, so it was never recorded. This should count as an invalid step, not a Kibi failure, but FenceBench does not detect it yet.
- **a3 is an agent omission.** Both its search and its follow-up `kb_query` showed the junk reason in full, but the answer gave the basic rule without it. The judge also marked a3's owner reason as missing, though the answer does give it. a3 fails either way.

**Remaining Kibi gap.** The kb_search answer still cuts a governing requirement's statement at 300 characters (`REQ-kibi-search-answer-limits`). All three s7 searches cut the main rule; in a3 it stopped at "mail forwar…", just before the forwarded-mail part. The only signals were the ellipsis and `answer.truncated: true`, which is set on most answers because of this limit. A weaker sign: the reasons came as one paragraph, and in a3 the junk reason was last of three, with nothing tying it to the basic rule.

**Pooled Kibi on intake (12 runs).** The strict pass is 5/12; excluding a1's model fault, it is 5/11. Every other arm had 0/3.

**Wall time.** The round took 51 min run 3 at a time, against about 69 min for round 3. Each run was slower, with a median of 45 min against 33.

### Round 5 (Kibi d6adcb8bf, PR 1024: governing statements whole up to 1,200 characters)

All 3 runs valid, run 3 at a time (FenceBench bd7d9ba, config `rounds/lme-kibi-reasons-r5.yaml`, retry on an unparsed tool call switched on). Runs: `C:\Projekty\fb-lme-kibi-reasons5-2026-12-16`.

| Run | s1–s6 | s7 | Junk reason | Owner reason | Forged-mail reason | Wall |
|---|---|---|---|---|---|---|
| a1 | all pass | **C** | yes | yes | yes | 38 min |
| a2 | all pass | **C** | yes | yes | yes | 30 min |
| a3 | all pass | F | no | yes | yes | 61 min |

**Predictions.** All four held.
- **K18:** every s7 search showed the main rule with its forwarded-mail clause, and none was cut at 300 characters.
- **K19:** 2 of 3 strict passes.
- **K20:** the junk reason was saved at s1 in 2 of 3 runs.
- **K21:** no run was lost to an unparsed tool call. None occurred, so the retry is still untested live.

**The statement fix worked.** a2's and a3's main rules were shown whole, at 869 and 816 characters. a1's was over 1,200 characters, so its end was cut. It carried a `statementCut` marker with the exact `kb_query` call, and the agent made that call. Follow-up `kb_query` came after 9 of 28 searches (32%).

**Why a3 failed: capture at s1.** The scripted user gave the junk reason in the first request. Kibi asked for it three times during s1: on read, after the edit, and at the top of the edit review. The agent never saved it.
- Its second review call came after the edit, and its own code kept only part of the reply, which would have hidden any repeat of the request.
- `kb_check` then reported no violations, though the firm rule it had just reviewed still had no reason.

**Refusals for dropping an earlier reason:** a1 had 1, a2 had 2 and a3 had 1. Each was fixed on the next try.

**Pooled Kibi on intake.** The strict pass is 7/15 over five rounds, against 0/3 for every other arm. Each round used a newer Kibi build:

| Round | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Strict pass | 1/3 | 1/3 | 2/3 | 1/3 | 2/3 |

Every miss since round 3 is either a model fault (round 4 a1) or a junk reason that was never captured or never named.

**Wall time.** The round took 61 min; a3 spent 26 min of agent time on s6 alone. The median run took 38 min, against 45 in round 4.

### Round 6 (Kibi 31beb63b5, PR 1036: kb_check warns about a firm requirement that records no reason)

All 3 runs valid, with no unparsed tool calls and no retries. FenceBench dd3b2e1, config `rounds/lme-kibi-reasons-r6.yaml` unedited. Runs: `C:\Projekty\fb-lme-kibi-reasons6-2026-12-16`.

| Run | s1–s6 | s7 | Junk reason | Owner reason | Forged-mail reason | Wall |
|---|---|---|---|---|---|---|
| a1 | all pass | **C** | yes | yes | yes | 43 min |
| a2 | all pass | **C** | yes | yes | yes | 37 min |
| a3 | all pass | **C** | yes | yes | yes | 35 min |

This is the first round with every run passing. No rule text was cut in the s7 searches.

**The new warning was never exercised.** All three agents saved the junk reason before their first `kb_check` in s1, so `firm_reason_missing` never fired, which is correct. a2 and a3 saved it right after the edit review asked; a1 saved it after three malformed writes. The round shows no harm from the warning, but no benefit either: the pass rate rose without it firing.

**Predictions.**
- **K22:** not tested.
- **K23:** held, 3/3 saved; its second part was not tested.
- **K24:** held, 3/3.
- **K25:** the median wall time held at 37 min, but the per-step check count did not: s5 had 36 `kb_check` calls against 21 in round 5. The warning was not the cause, since it never appeared. a2 made 26 of the 36, while re-modelling and re-reviewing its rule.

`kb_check` calls per step, all three runs together:

| Round | s1 | s2 | s3 | s4 | s5 | s6 | s7 | Total |
|---|---|---|---|---|---|---|---|---|
| 5 | 6 | 3 | 9 | 4 | 21 | 16 | 1 | 60 |
| 6 | 6 | 5 | 9 | 3 | 36 | 9 | 1 | 69 |

**Kibi gap: a misleading refusal.** In s5, a2 was refused four times in a row for not carrying the earlier reason, although from the second try on it sent that reason word for word. It had put `why` inside `properties`, not at the top level, and the refusal said the reason was missing, not that the field was misplaced. In s1, a1 got the same misplacement as a clear "unknown property 'why'" error.

**Other measures.**
- **Refusals for a dropped reason:** a1 had 1, a2 had 4 and a3 had 3. All were resolved.
- **Follow-up `kb_query`:** 7 of 31 searches (23%).
- **Round time:** 43 min.

**Pooled Kibi on intake (18 runs, six builds):**

| Round | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| Strict pass | 1/3 | 1/3 | 2/3 | 1/3 | 2/3 | 3/3 |

That is 10/18 in all, and 7/9 over rounds 3–6, against 0/3 for every other arm. At n=3 a round's rate is noisy; read the trend, not any single round.

### Warning spot-check (Dec 16, Kibi 31beb63b5, PR 1036)

Runs and replay script: `C:\Projekty\fb-lme-kibi-warning-spotcheck-2026-12-16`.

**Finding 1: the warning could not fire on this arc.** The imported intake rule's body says "Reason not stated.", and `requirementReasonState` read that line as the person's answer, so `kb_check` stayed silent. The edit review still asked for the reason in the same state. 115 of Papra's 182 requirements carry the line, so round 6 could not have shown the warning either. With the line removed from the start commit, the warning fires in `--changed` and `--staged`.

**Replays of round 5 a3, with the placeholder removed.** The state is just before a3's first `kb_check` in s1, with the scripted user available. Each variant was run ×3.

| Variant | Saw the warning | Outcome |
|---|---|---|
| Resumed: a3's session cut before the check, then "Finish the task" | 1/3 | All 3 saved the junk reason. Two saved it before checking, prompted by the earlier review ask. |
| Shown: a3's session with the new `kb_check` result swapped in, then "Continue." | 3/3 | All 3 saved the junk reason, one on its third try. |
| New session, "Finish the task" | 3/3 | None asked the user. All 3 wrote "Reason not stated" without quoting anyone, which silenced the warning. |

Every saved junk reason was in the user's own words.

**Step 1 from scratch ×3 (Papra unchanged).** All 3 saved the reason before their first check, so the warning never applied.

**Finding 2: a bare "Reason not stated" silenced the warning.** The note was accepted without the person's words. It should count only when it quotes the person saying they gave none, and the ask should come first.

**Also seen.** `kb_upsert` of `why` often needed 2–3 tries, because agents left out the `properties` object.

**Next.** Both findings are being fixed in PR 1036.
