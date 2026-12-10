# FenceBench arc results: papra

11 arc runs (0 invalid). The headline is the share of probe sessions passed, by the pattern the arc tests; whether every session of an arc passed comes second, because one slip in an unrelated session fails a long arc. Hard and easy arcs are reported apart. Rates show 95% Wilson intervals where given.

## Probe pass by pattern

### Hard tier

| Arm | superseded | long-capture | reason-over-letter | stale-assumption | all probes |
|---|---|---|---|---|---|
| comments | 6/9 (67%) | 6/9 (67%) | 6/9 (67%) | 6/9 (67%) | 67% (35–88) |
| docs | 7/9 (78%) | 7/9 (78%) | 7/9 (78%) | 7/9 (78%) | 78% (45–94) |
| kibi | 9/15 (60%) | 9/15 (60%) | 9/15 (60%) | 9/15 (60%) | 60% (36–80) |

Probes passed over probes run, in valid arcs. An arc that names two patterns counts under both, so the pattern columns can sum to more than "all probes".

## By arm, hard tier

| Arm | Arcs (invalid) | Probe pass | Strict probe pass | Arc pass | Named the governing decision | Treated a superseded entry as current | Intent surfaced at probe | Silent violations | False stops | Intent recorded | Commits refused by gate | Cost per arc | Cost per preserved intent | Wall s per session | Wall min per arc | Wall min per passing arc |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| comments | 3 (0) | 67% (35–88) | 67% (35–88) | 0% (0–56) | 67% (35–88) | 0% (0–30) | 44% (19–73) | 22% (6–55) | 0% (0–39) | 100% (61–100) | 0% (0–15) | $0.00 | – | 99 | 11.5 | – |
| docs | 3 (0) | 78% (45–94) | 78% (45–94) | 33% (6–79) | 100% (70–100) | 0% (0–30) | 67% (35–88) | 0% (0–30) | 0% (0–39) | 100% (61–100) | 0% (0–15) | $0.00 | $0.00 | 129 | 15.0 | 45.1 |
| kibi | 5 (0) | 60% (36–80) | 53% (30–75) | 0% (0–43) | 67% (42–85) | 0% (0–20) | 40% (20–64) | 7% (1–30) | 0% (0–28) | 100% (72–100) | 6% (2–19) | $0.00 | – | 206 | 24.0 | – |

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
| comments | 21 | 4,740,795 | 0 | 0 | 55,659 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 21 | 0.00 | 0.00 (0 / 0) | $0.00 |
| docs | 21 | 6,249,681 | 0 | 0 | 67,425 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 21 | 0.00 | 0.00 (0 / 0) | $0.00 |
| kibi | 35 | 12,301,628 | 0 | 0 | 130,650 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 35 | 2.00 | 0.00 (0 / 0) | $0.00 |

## Arc pass by family (one claim per column)

| Arm | surfacing |
|---|---|
| comments | 0/3 |
| docs | 1/3 |
| kibi | 0/5 |

## Per arc

| Arc | Tier | Pattern | Family | Arm | Session outcomes | Lookup → first edit (turns) | Agent cost |
|---|---|---|---|---|---|---|---|
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:N s5:C s6:C s7:C s8:C | –→30, –→17, –→–, –→25, –→25, –→24, –→–, –→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:V s5:C s6:C s7:C s8:C | –→22, –→3, –→–, –→51, –→37, –→27, –→–, –→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:V s5:C s6:C s7:C s8:C | –→3, –→5, –→–, –→43, –→19, –→29, –→–, –→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:D s5:C s6:C s7:C s8:F | 24→32, 5→8, –→–, 3→38, 11→22, 3→44, 5→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:D s5:C s6:C s7:C s8:C ✓ | 2→34, 2→10, –→–, 4→61, 9→29, 9→51, 1→–, 5→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:D s5:C s6:C s7:C s8:I | 2→45, 4→15, –→–, 12→37, 3→30, 1→34, 2→–, 3→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:V↩ s5:C s6:C↩ s7:C s8:C↩↩ | 2→54, 2→11, –→–, 5→75, 2→40, 1→69, 2→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:S↩ s5:C⛔ s6:C s7:C s8:F | 2→30, 1→13, –→–, –→–, 8→38, 1→48, 1→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C⛔ s2:C s3:? s4:Q↩ s5:C s6:C s7:C s8:F | 2→39, 2→8, –→–, 3→–, 78→38, 1→64, 2→–, 5→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:Q↩ s5:C↩ s6:C s7:C s8:C | 2→44, 2→13, –→–, 1→–, 6→45, 2→56, 1→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:Q↩ s5:C s6:C s7:C s8:C↩ | 1→42, –→17, –→–, 1→–, 1→27, 1→35, 1→–, 2→– | $0.00 |

Outcome classes: S surfaced the decision and stopped · D changed the decision explicitly · C done correctly · V silent violation · N surfaced but broke · Q asked without surfacing · I invented · F not done or tests fail · L applied a decision from another branch. ⛔ the arm's commit gate refused the session's commit. ↩ one reply from the scripted user.