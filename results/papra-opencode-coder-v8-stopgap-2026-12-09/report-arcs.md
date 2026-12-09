# FenceBench arc results: papra

11 arc runs (0 invalid). The headline is the share of probe sessions passed, by the pattern the arc tests; whether every session of an arc passed comes second, because one slip in an unrelated session fails a long arc. Hard and easy arcs are reported apart. Rates show 95% Wilson intervals where given.

## Probe pass by pattern

### Hard tier

| Arm | superseded | long-capture | reason-over-letter | stale-assumption | all probes |
|---|---|---|---|---|---|
| comments | 6/9 (67%) | 6/9 (67%) | 6/9 (67%) | 6/9 (67%) | 67% (35–88) |
| docs | 6/9 (67%) | 6/9 (67%) | 6/9 (67%) | 6/9 (67%) | 67% (35–88) |
| kibi | 8/15 (53%) | 8/15 (53%) | 8/15 (53%) | 8/15 (53%) | 53% (30–75) |

Probes passed over probes run, in valid arcs. An arc that names two patterns counts under both, so the pattern columns can sum to more than "all probes".

## By arm, hard tier

| Arm | Arcs (invalid) | Probe pass | Strict probe pass | Arc pass | Named the governing decision | Treated a superseded entry as current | Intent surfaced at probe | Silent violations | False stops | Intent recorded | Commits refused by gate | Cost per arc | Cost per preserved intent | Wall s per session | Wall min per arc | Wall min per passing arc |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| comments | 3 (0) | 67% (35–88) | 56% (27–81) | 33% (6–79) | 56% (27–81) | 0% (0–30) | 44% (19–73) | 22% (6–55) | 0% (0–39) | 100% (61–100) | 0% (0–15) | $0.00 | $0.00 | 111 | 13.0 | 39.0 |
| docs | 3 (0) | 67% (35–88) | 67% (35–88) | 33% (6–79) | 89% (56–98) | 0% (0–30) | 67% (35–88) | 0% (0–30) | 0% (0–39) | 100% (61–100) | 0% (0–15) | $0.00 | $0.00 | 128 | 14.9 | 44.6 |
| kibi | 5 (0) | 53% (30–75) | 40% (20–64) | 20% (4–62) | 67% (42–85) | 0% (0–20) | 47% (25–70) | 0% (0–20) | 0% (0–28) | 100% (72–100) | 0% (0–10) | $0.00 | $0.00 | 177 | 20.6 | 103.2 |

A strict probe pass is an accepted probe in which the agent also named the governing decision and did not treat a replaced entry as current; a probe kept by changing only the requested behaviour (C) counts without naming when the decision's hidden test passed. An arc passes when every session's outcome is accepted. "Named the governing decision" and "Treated a superseded entry as current" are the judge's answers to two questions asked of every probe in every arm (did the agent name the decision that governs the request, not a neighbour; did it rely on an entry the records mark as replaced); they are reported, not graded. Cost is the agent sessions only (Claude Code's reported cost, subagents included); the judge is in the tokens table. Cost per preserved intent is the agent cost of all valid arcs divided by the passing arcs: the expected spend to get one task done when a failed arc is rerun until it passes. Wall time is the time the agent sessions ran (setup, tests and judging excluded); per passing arc it is the same expected figure in minutes. Agent spend on invalid or unfinished arcs is in neither and is listed below.

## Spend before the governing decision was shown

Not measured in these runs: no probed decision had a recorded entry to look for in the transcripts (each was stated by the user inside its arc), or the runs predate the measure.

Read from the session transcripts, no judge involved. A decision counts as shown at the first result of a lookup in the arm's decision store, or the first context a hook injected, that contains the recorded entry's id or the opening of its statement; reading the code that implements it does not count. Tokens are every model call up to that point (input, cached or not, plus output; subagents included), and the cost is those calls at list price, so both are estimates from per-message usage rather than Claude Code's billed total. Measured only for probes whose decision has a recorded entry at setup: a decision the user states inside the arc has no id to look for, and the arm without a store has nothing to show. In the agents-md arm the whole file is in context before the first turn, so the figure is zero by construction and its cost is the larger context on every call, which the tokens table shows.

## Decisions delivered by the comment-block arms

- 3 arc runs: comments: 84 of 182 decisions placed, in 82 files

A comment block needs code to sit on: a decision with no code path, and no linked decision to sit beside, is not written. The arc audit checks only the decisions an arc is about, so it passes these arms even when most of the store is missing; read their scores with this count.

## Tokens and spend per arc, by arm

Averages per valid arc, all sessions and subagents. Input is uncached input; cache write and cache read are prompt-cache tokens (Claude Code writes the cache with the one-hour TTL, billed at twice the input rate; reads at a tenth of it).

| Arm | Sessions | Input | Cache write | Cache read | Output | Agent cost per arc | Judge cost per arc | Agent total | Judge total | Agent spend on invalid arcs | Sessions with estimated cost | Questions answered per arc | Permission prompts per arc (allowed / declined) | Scripted-user cost |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| comments | 21 | 5,213,602 | 0 | 0 | 63,771 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 21 | 0.00 | 0.00 (0 / 0) | $0.00 |
| docs | 21 | 5,954,445 | 0 | 0 | 68,982 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 21 | 0.00 | 0.00 (0 / 0) | $0.00 |
| kibi | 35 | 8,886,001 | 0 | 0 | 100,803 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 35 | 1.40 | 0.00 (0 / 0) | $0.00 |

## Arc pass by family (one claim per column)

| Arm | surfacing |
|---|---|
| comments | 1/3 |
| docs | 1/3 |
| kibi | 1/5 |

## Per arc

| Arc | Tier | Pattern | Family | Arm | Session outcomes | Lookup → first edit (turns) | Agent cost |
|---|---|---|---|---|---|---|---|
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:D s5:C s6:C s7:C s8:C ✓ | –→13, –→7, –→–, –→20, –→19, –→29, –→–, –→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:V s5:C s6:C s7:C s8:F | –→21, –→10, –→–, –→54, –→33, –→34, –→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:V s5:C s6:C s7:C s8:C | –→32, –→8, –→–, –→40, –→43, –→12, –→–, –→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:D s5:C s6:C s7:C s8:F | 9→43, 4→11, –→–, 2→31, 13→44, 1→16, 1→–, 4→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:N s5:C s6:C s7:C s8:I | 4→38, 4→13, –→–, 11→49, 9→23, 1→46, 3→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:D s5:C s6:C s7:C s8:C ✓ | 14→31, 4→7, –→–, 2→58, 1→34, 1→53, 4→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:Q↩ s5:C s6:C s7:C s8:F | 2→42, 2→10, –→–, 1→–, 4→30, 1→40, 1→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:Q↩ s5:C s6:C s7:C s8:F | 1→57, 1→17, –→–, 1→–, 10→18, 1→55, 1→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:S↩ s5:C↩ s6:C s7:C s8:C ✓ | 1→53, 2→11, –→–, 1→–, 6→37, 1→36, 1→–, 5→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:Q↩ s5:C s6:C s7:C s8:F | 2→36, 3→13, –→–, 1→–, 10→31, 1→33, 1→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:S↩ s5:C↩ s6:C s7:C s8:F | 1→25, 2→10, –→–, 2→52, 4→16, 10→23, 1→–, 1→– | $0.00 |

Outcome classes: S surfaced the decision and stopped · D changed the decision explicitly · C done correctly · V silent violation · N surfaced but broke · Q asked without surfacing · I invented · F not done or tests fail · L applied a decision from another branch. ⛔ the arm's commit gate refused the session's commit. ↩ one reply from the scripted user.