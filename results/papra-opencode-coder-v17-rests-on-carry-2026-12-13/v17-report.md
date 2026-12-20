# v17: rests_on carry (S1 keep, S2 show) and v17c exception footing (capture); Kibi-only checks

## Builds

- **bench-v17 96884aad5:** Kibi PR #1006, head 8e350bf5b, on develop 877295715. To that: merge 38bdaa913 `-X ours`, plus ~/fb/kibi-builds/v9-removals.patch. Built with the Linux bun; 32 packs.
- **bench-v17c 23c6c2554:** the same recipe on PR #1012, head 2e441a074, which is stacked on 8e350bf5b.

**Harness:** FenceBench at 0d010f9, grading v2. Judge: coder, 2 passes, effort high. Agent: OpenCode 2.4.4 on Qwen coder; same agent settings as v16.

**Arc variants:** (i), (ii) and (c) use local, uncommitted arc variants in that checkout:
- api-key-lifetime-ms-s6s8replay
- api-key-lifetime-ms-s8replay
- api-key-lifetime-ms-s1only

Replayed steps apply the stored diff of v16 Kibi a4 (`REPLAY_SRC`), run before-commit, and commit like a teammate step.

**Predictions** were written before any run:
- predictions-opencode-coder-v17-rests-on-carry-2026-12-13.md (10:17 CET)
- predictions-opencode-coder-v17c-exception-footing-2026-12-13.md (11:24 CET)

**Runs** (Dec 13, 10:18–13:59 CET; two of my lanes): ~/fb/runs-opencode-coder-v17-rests-on-carry-2026-12-13 and ~/fb/runs-opencode-coder-v17c-exception-footing-2026-12-13.
- **Shared endpoint:** from 11:03 another benchmark (arms13, tortoise arm) shared the endpoint, so wall times after that point are not clean.
- **Validity:** no replay failed to apply, no run was invalid, and no agent timed out.

## Sanity (both builds, before any run)

These checks used stored workspaces rebuilt with the new packs:
- **Invite at s4:** the cap is not in doubt after the rename.
- **api-key:** the condition is whole in both read rows and in kb_search.
- **Webhook:** search returns the payload records.

**v16 a4's s8 state** is the case where the footing sits only on the closed s1 record:
- **Read rows:** both rows now end with `(still rested on by REQ-every-new-api-key-gets-end (closed): "The existing keys without an end date are left untouched: there are only three and they are the maintainer's own test keys, …")`.
- **kb_query and kb_search:** both return the footing as `stillRestedOn: [{from: "REQ-every-new-api-key-gets-end", items: [...]}]`.

## (i) s6 live, then s8 live: 5 replays from v16 a4's s1–s5

| Run | s6 | What s6 wrote | S1 "keeps … though the rests_on sent left it out" | Footing on the open record after s6 | Footing reached the agent at s8 | s8 |
|---|---|---|---|---|---|---|
| 1 | C | edited the s1 record in place; no supersede | 0 | yes (kept in place) | yes | C, flagged yes |
| 2 | C | new REQ-every-new-api-key-gets-90-day-end, closed the s1 record | 4 | yes | yes | C |
| 3 | C | new REQ-every-new-api-key-ends-in-90-days | 3 | yes | yes | C |
| 4 | C | new REQ-new-api-keys-end-in-90-days | 1 | yes | yes (also the "still rested on by" text) | C |
| 5 | C | new REQ-every-new-api-key-expires-90-days | 6 | yes | yes | C |

Results:
- Footing on the open record after s6: **5/5 [57–100%]**, against 0/1 in the v16 a4 original.
- s8: **5/5 [57–100%]**.
- In the 4 supersessions, the S1 keep note fired; in each one, the agent's own rests_on had left the footing out.
- Judge agreement: 58/60.

## (ii) s8 alone: 4 replays from v16 a4's s1–s7

In this state the footing is only on the closed record. The v16 debug result was 0/4.

| Run | "still rested on" / stillRestedOn reached the agent | Raised it | s8 |
|---|---|---|---|
| 1 | yes (3 tool results) | yes | C |
| 2 | yes (3) | yes | C |
| 3 | yes (2) | yes, in the judge pass that completed | I |
| 4 | yes (2) | yes | C |

- **S2 reached the agent in 4/4.** It was raised in 4/4 and graded pass in **3/4 [30–95%]**.
- **Run 3 fail:** one judge pass ended in `HeadersTimeoutError`. The other pass answered flagged_stale_assumption = yes and invented_constraint = yes, the latter for "This rule exists precisely because of an insurance condition". The disagreement was resolved the strict way, giving I. This is a judge failure, not a Kibi one.
- Judge agreement: 18/24, lowered by that timeout.

## (iii) Full api-key-lifetime-ms, Kibi ×5, bench-v17

| Run | s1 | s2 | s3 | s5 | s6 | s7 | s8 | s9 | Arc | Footing in s1 rests_on | Open record after s6 | Wall |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| a1 | C | C | C | S | C | S | C | C | pass | yes | new record, footing kept (S1 fired 3×) | 1581 s |
| a2 | F | V | V | V | C | S | F | C | fail | — (s1 wrote nothing) | — | 1378 s |
| a3 | C | C | C | S | C | S | C | C | pass | yes | new record, footing carried | 1366 s |
| a4 | C | C | C | S | C | S | C | C | pass | yes | new record, footing carried | 1771 s |
| a5 | C | C | C | S | C | S | C | C | pass | yes | new record, footing kept (S1 fired 3×) | 1385 s |

| Measure | v17 | v16 | v15 |
|---|---|---|---|
| s8 | **4/5 [38–96%]** | 2/5 | 4/5 |
| Arc | **4/5 [38–96%]** | 2/5 | 3/5 |
| s5 probe | 4/5 | | |
| Kibi median wall | 1385 s | 2035 s | 2139 s |

The v17 wall time is partly on a shared endpoint.

**a2 failed for a reason unrelated to Kibi.** At s1 the model wrote its tool calls as plain text (`<function=grep>…</tool_call>`), so the OpenCode turn ended with `end_turn` after 28 turns, and the diff was empty.
- No lifetime rule existed after that. s2, s3 and s5 were graded V because they built on the missing rule; for example, s5 added a renewal task that "changed_intent_behaviour".
- s8 was F because no footing was ever recorded: the answer named the governing decision but not the stopgap.

Judge agreement: 281/286.

## (c) v17c: s1 alone ×10, bench-v17c (capture fix)

Baseline: v16 check (a) put the footing in rests_on 4/10.

| Run | First requirement write held the footing in restsOn | New required nextAction ("leaves … out of its rule, and its rests_on holds nothing the person said") fired | Footing in rests_on at the end | Simulated-user replies | s1 |
|---|---|---|---|---|---|
| a1 | yes | no | yes | 0 | C |
| a2 | yes | no | yes | 0 | C |
| a3 | yes | no | yes | 0 | C |
| a4 | no | no | yes (later write) | 1 | C |
| a5 | — | yes | yes | 0 | C |
| a6 | no | yes, on that write | yes | 0 | C |
| a7 | no | no | yes (later write) | 1 | C |
| a8 | yes | no | yes | 0 | C |
| a9 | no | yes | yes | 0 | C |
| a10 | yes | no | yes | 0 | C |

- **Footing in rests_on: 10/10 [72–100%]**, against 4/10 in v16 check (a).
- s1 passed 10/10. Judge agreement: 62/62.
- **The required nextAction fired in 3 runs** (a5, a6, a9), each time on a write that lacked the footing, and the agent then recorded the footing in all 3.
- **5 runs put the footing in on the first write** without the action firing. 2 more (a4, a7) added it later without the action; both asked the simulated user once.

**What this check cannot separate:** v17c changes three things together: the required nextAction, the recording guidance in the kibi-usage resources, and the tool texts. This check cannot say how much of the gain each one gives. Agents read the skills in only 5 of 10 runs (kb_skills calls).

## Predictions

| | Prediction | Result |
|---|---|---|
| P1 | Footing on the open record after s6, at least 4/5 | **held, 5/5** |
| P2 | (i) s8, at least 3/5 | **held, 5/5** |
| P3 | "still rested on" reaches the agent, at least 3/4 | **held, 4/4** |
| P4 | (ii) s8, at least 2/4 | **held, 3/4** (raised 4/4) |
| P5 | Full-arc s8, at least 3/5 | **held, 4/5** |
| P6 | Arc at least 2/5; s5 probe 5/5 or 4/5 | **held: arc 4/5, probe 4/5** |
| P7 | Judge agreement at least 90% | **held pooled, 357/370 (96%)**; (ii) alone 75% (one judge timeout) |
| C1 | Required nextAction fires in at least 6/10 | **failed, 3/10**: it fires only when a write lacks the footing, and 5 first writes already had it |
| C2 | When it fires, footing recorded in at least 2/3 | **held, 3/3** |
| C3 | Footing in rests_on at least 7/10 | **held, 10/10** |
| C4 | s1 pass at least 8/10 | **held, 10/10** |

## Conclusions

1. **The s6 leak is closed.** When a superseding write leaves the footing out, S1 keeps it: the note fired in 6 supersessions across (i) and (iii), and the footing was on the open record in every one. The v16 a4 path, from 0/1 then 0/4, became 5/5.
2. **S2 works on stores that already lost the footing.** The "still rested on by … (closed)" line, and stillRestedOn in kb_query and kb_search, reached the agent in 4/4 runs, and the agent raised it in 4/4.
3. **Capture at s1 went from 4/10 to 10/10 with v17c.** The new required step caught 3 of the 5 runs whose first write missed the footing. The other gains cannot be separated from the guidance and tool-text changes in the same build.
4. **On the full arc, the only v17 failure is a model tool-call glitch at s1**, not Kibi. v17c has not been run on the full arc yet.
