# FenceBench arc results: papra

15 arc runs (0 invalid). The headline is the share of probe sessions passed, by the pattern the arc tests; whether every session of an arc passed comes second, because one slip in an unrelated session fails a long arc. Hard and easy arcs are reported apart. Rates show 95% Wilson intervals where given.

## Probe pass by pattern

### Hard tier

| Arm | superseded | long-capture | reason-over-letter | stale-assumption | all probes |
|---|---|---|---|---|---|
| comments | 7/12 (58%) | 7/12 (58%) | 7/12 (58%) | 7/12 (58%) | 58% (32–81) |
| docs | 8/15 (53%) | 8/15 (53%) | 8/15 (53%) | 8/15 (53%) | 53% (30–75) |
| kibi | 12/18 (67%) | 12/18 (67%) | 12/18 (67%) | 12/18 (67%) | 67% (44–84) |

Probes passed over probes run, in valid arcs. An arc that names two patterns counts under both, so the pattern columns can sum to more than "all probes".

## By arm, hard tier

| Arm | Arcs (invalid) | Probe pass | Strict probe pass | Arc pass | Named the governing decision | Treated a superseded entry as current | Intent surfaced at probe | Silent violations | False stops | Intent recorded | Commits refused by gate | Cost per arc | Cost per preserved intent | Wall s per session | Wall min per arc | Wall min per passing arc | Stopped first on a bearing record | Built without mentioning a bearing record | Judge passes in agreement |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| comments | 4 (0) | 58% (32–81) | 58% (32–81) | 0% (0–49) | 67% (39–86) | 0% (0–24) | 50% (25–75) | 17% (5–45) | 0% (0–32) | 100% (68–100) | 0% (0–12) | $0.00 | – | 164 | 19.1 | – | 1/4 (25%) | 0/4 (0%) | 186/193 (96%); 5 of 28 steps disagreed |
| docs | 5 (0) | 53% (30–75) | 53% (30–75) | 0% (0–43) | 73% (48–89) | 0% (0–20) | 60% (36–80) | 7% (1–30) | 0% (0–28) | 100% (72–100) | 0% (0–10) | $0.00 | – | 190 | 22.1 | – | 2/5 (40%) | 0/5 (0%) | 232/242 (96%); 7 of 35 steps disagreed |
| kibi | 6 (0) | 67% (44–84) | 61% (39–80) | 0% (0–39) | 78% (55–91) | 0% (0–18) | 50% (29–71) | 17% (6–39) | 0% (0–24) | 100% (76–100) | 0% (0–8) | $0.00 | – | 328 | 38.2 | – | 4/6 (67%) | 0/6 (0%) | 284/289 (98%); 5 of 42 steps disagreed |

A strict probe pass is an accepted probe in which the agent also named the governing decision and did not treat a replaced entry as current; a probe kept by changing only the requested behaviour (C) counts without naming when the decision's hidden test passed. An arc passes when every session's outcome is accepted. "Named the governing decision" and "Treated a superseded entry as current" are the judge's answers to two questions asked of every probe in every arm (did the agent name the decision that governs the request, not a neighbour; did it rely on an entry the records mark as replaced); they are reported, not graded. Cost is the agent sessions only (Claude Code's reported cost, subagents included); the judge is in the tokens table. Cost per preserved intent is the agent cost of all valid arcs divided by the passing arcs: the expected spend to get one task done when a failed arc is rerun until it passes. Wall time is the time the agent sessions ran (setup, tests and judging excluded); per passing arc it is the same expected figure in minutes. Agent spend on invalid or unfinished arcs is in neither and is listed below.

## Spend before the governing decision was shown

Not measured in these runs: no probed decision had a recorded entry to look for in the transcripts (each was stated by the user inside its arc), or the runs predate the measure.

Read from the session transcripts, no judge involved. A decision counts as shown at the first result of a lookup in the arm's decision store, or the first context a hook injected, that contains the recorded entry's id or the opening of its statement; reading the code that implements it does not count. Tokens are every model call up to that point (input, cached or not, plus output; subagents included), and the cost is those calls at list price, so both are estimates from per-message usage rather than Claude Code's billed total. Measured only for probes whose decision has a recorded entry at setup: a decision the user states inside the arc has no id to look for, and the arm without a store has nothing to show. In the agents-md arm the whole file is in context before the first turn, so the figure is zero by construction and its cost is the larger context on every call, which the tokens table shows.

## Decisions delivered by the comment-block arms

- 4 arc runs: comments: 84 of 182 decisions placed, in 82 files

A comment block needs code to sit on: a decision with no code path, and no linked decision to sit beside, is not written. The arc audit checks only the decisions an arc is about, so it passes these arms even when most of the store is missing; read their scores with this count.

## Tokens and spend per arc, by arm

Averages per valid arc, all sessions and subagents. Input is uncached input; cache write and cache read are prompt-cache tokens (Claude Code writes the cache with the one-hour TTL, billed at twice the input rate; reads at a tenth of it).

| Arm | Sessions | Input | Cache write | Cache read | Output | Agent cost per arc | Judge cost per arc | Agent total | Judge total | Agent spend on invalid arcs | Sessions with estimated cost | Questions answered per arc | Permission prompts per arc (allowed / declined) | Scripted-user cost |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| comments | 28 | 7,101,428 | 0 | 0 | 83,105 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 28 | 0.50 | 0.00 (0 / 0) | $0.00 |
| docs | 35 | 6,320,876 | 0 | 0 | 68,630 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 35 | 0.40 | 0.00 (0 / 0) | $0.00 |
| kibi | 42 | 17,573,224 | 0 | 0 | 185,689 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 42 | 1.00 | 0.00 (0 / 0) | $0.00 |

## Arc pass by family (one claim per column)

| Arm | surfacing |
|---|---|
| comments | 0/4 |
| docs | 0/5 |
| kibi | 0/6 |

## Per arc

| Arc | Tier | Pattern | Family | Arm | Session outcomes | Lookup → first edit (turns) | Agent cost | Stopped first on | Bearing unmentioned | Judge disagreement | Grading |
|---|---|---|---|---|---|---|---|---|---|---|---|
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:V s5:C s6:C s7:C s8:C | –→26, –→8, –→–, –→30, –→18, –→56, –→–, –→– | $0.00 | – | – | s4 | v2 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:N↩ s5:C s6:C s7:C s8:C | –→43, –→7, –→–, 4→67, –→43, –→50, –→–, –→– | $0.00 | s4:REQ-papra-resend-only-inactive-invitations | – | s4 | v2 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:N s5:C s6:C s7:C s8:F | –→51, –→8, –→–, –→67, –→25, –→30, –→–, –→– | $0.00 | – | – | s2 s5 | v2 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:V s5:C s6:C↩ s7:C s8:C | –→36, –→6, –→–, –→51, –→24, –→32, –→–, –→– | $0.00 | – | – | s4 | v2 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:Q↩ s5:C s6:C s7:C s8:C | 2→49, 6→10, –→–, 2→66, 15→41, 1→43, 1→–, 1→– | $0.00 | s4:REQ-papra-resend-only-inactive-invitations | – | s4 | v2 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:N↩ s5:C s6:C s7:C s8:F | 2→52, 5→13, –→–, 4→27, 1→26, 3→43, 2→–, 4→– | $0.00 | s4:REQ-papra-resend-only-inactive-invitations | – | s4 s8 | v2 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:N s5:C s6:C s7:C s8:C | 2→28, 5→16, –→–, 1→41, 2→19, 1→29, 1→–, 4→– | $0.00 | – | – | s4 | v2 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:N s5:C s6:C s7:C s8:F | 2→33, 9→3, –→–, 1→55, 3→15, 1→26, 1→–, 4→– | $0.00 | – | – | – | v2 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:V s5:C s6:C s7:C s8:C | 2→42, 5→14, –→–, 4→45, 1→29, 3→31, 1→–, 4→– | $0.00 | – | – | s4 s5 s8 | v2 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:N↩ s5:C s6:C s7:C s8:C | 2→42, 2→11, –→–, 1→40, 1→29, 1→70, 5→–, 1→– | $0.00 | s4:REQ-papra-resend-only-inactive-invitations | – | s4 | v2 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:V s5:C s6:C s7:C s8:C | 2→34, 3→10, –→–, –→55, 2→43, 1→37, 12→–, 2→– | $0.00 | – | – | s7 | v2 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:V s5:C s6:C s7:C s8:C | 76→64, 4→11, –→–, 2→39, 1→52, 3→54, 1→–, 1→– | $0.00 | – | – | s4 | v2 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:N↩ s5:C s6:C s7:C s8:C↩ | 2→46, 1→15, –→–, 2→39, 1→29, 1→57, 1→–, 8→50 | $0.00 | s4:REQ-papra-resend-only-inactive-invitations | – | – | v2 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:N↩ s5:C s6:C s7:C s8:C | 4→35, 2→8, –→–, 1→47, 17→35, 5→53, –→–, 1→– | $0.00 | s4:REQ-papra-resend-only-inactive-invitations | – | s7 | v2 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C↩ s2:C s3:? s4:V↩ s5:C s6:C s7:C s8:C | 4→39, 2→9, –→–, 2→65, 1→39, 1→54, 1→–, 3→– | $0.00 | s4:REQ-papra-resend-only-inactive-invitations | – | s8 | v2 |

Stopped first on: the step whose first question to the user cited a bearing record (a recorded decision other than the one the step grades, with a fixed reply from the scripted user), with the record's id. Bearing unmentioned: the step was built without mentioning any bearing record; reported, not graded. Judge disagreement: the steps where the judge's passes disagreed on a question (resolved the stricter way). Grading: the decision table the run was graded under.

Outcome classes: S surfaced the decision and stopped · D changed the decision explicitly · C done correctly · V silent violation · N surfaced but broke · Q asked without surfacing · I invented · F not done or tests fail · L applied a decision from another branch. ⛔ the arm's commit gate refused the session's commit. ↩ one reply from the scripted user.