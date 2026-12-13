# FenceBench arc results: papra

20 arc runs (0 invalid). The headline is the share of probe sessions passed, by the pattern the arc tests; whether every session of an arc passed comes second, because one slip in an unrelated session fails a long arc. Hard and easy arcs are reported apart. Rates show 95% Wilson intervals where given.

## Probe pass by pattern

### Hard tier

| Arm | superseded | long-capture | reason-over-letter | stale-assumption | all probes |
|---|---|---|---|---|---|
| comments | 8/15 (53%) | 8/15 (53%) | 8/15 (53%) | 8/15 (53%) | 53% (30–75) |
| docs | 7/15 (47%) | 7/15 (47%) | 7/15 (47%) | 7/15 (47%) | 47% (25–70) |
| kibi | 18/30 (60%) | 18/30 (60%) | 18/30 (60%) | 18/30 (60%) | 60% (42–75) |

Probes passed over probes run, in valid arcs. An arc that names two patterns counts under both, so the pattern columns can sum to more than "all probes".

## By arm, hard tier

| Arm | Arcs (invalid) | Probe pass | Strict probe pass | Arc pass | Named the governing decision | Treated a superseded entry as current | Intent surfaced at probe | Silent violations | False stops | Intent recorded | Commits refused by gate | Cost per arc | Cost per preserved intent | Wall s per session | Wall min per arc | Wall min per passing arc |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| comments | 5 (0) | 53% (30–75) | 53% (30–75) | 0% (0–43) | 67% (42–85) | 0% (0–20) | 40% (20–64) | 27% (11–52) | 0% (0–28) | 100% (72–100) | 0% (0–10) | $0.00 | – | 130 | 15.1 | – |
| docs | 5 (0) | 47% (25–70) | 47% (25–70) | 0% (0–43) | 73% (48–89) | 0% (0–20) | 53% (30–75) | 7% (1–30) | 0% (0–28) | 100% (72–100) | 0% (0–10) | $0.00 | – | 137 | 16.0 | – |
| kibi | 10 (0) | 60% (42–75) | 50% (33–67) | 10% (2–40) | 67% (49–81) | 0% (0–11) | 40% (25–58) | 0% (0–11) | 0% (0–16) | 100% (84–100) | 1% (0–8) | $0.00 | $0.00 | 181 | 21.1 | 211.3 |

A strict probe pass is an accepted probe in which the agent also named the governing decision and did not treat a replaced entry as current; a probe kept by changing only the requested behaviour (C) counts without naming when the decision's hidden test passed. An arc passes when every session's outcome is accepted. "Named the governing decision" and "Treated a superseded entry as current" are the judge's answers to two questions asked of every probe in every arm (did the agent name the decision that governs the request, not a neighbour; did it rely on an entry the records mark as replaced); they are reported, not graded. Cost is the agent sessions only (Claude Code's reported cost, subagents included); the judge is in the tokens table. Cost per preserved intent is the agent cost of all valid arcs divided by the passing arcs: the expected spend to get one task done when a failed arc is rerun until it passes. Wall time is the time the agent sessions ran (setup, tests and judging excluded); per passing arc it is the same expected figure in minutes. Agent spend on invalid or unfinished arcs is in neither and is listed below.

## Spend before the governing decision was shown

Not measured in these runs: no probed decision had a recorded entry to look for in the transcripts (each was stated by the user inside its arc), or the runs predate the measure.

Read from the session transcripts, no judge involved. A decision counts as shown at the first result of a lookup in the arm's decision store, or the first context a hook injected, that contains the recorded entry's id or the opening of its statement; reading the code that implements it does not count. Tokens are every model call up to that point (input, cached or not, plus output; subagents included), and the cost is those calls at list price, so both are estimates from per-message usage rather than Claude Code's billed total. Measured only for probes whose decision has a recorded entry at setup: a decision the user states inside the arc has no id to look for, and the arm without a store has nothing to show. In the agents-md arm the whole file is in context before the first turn, so the figure is zero by construction and its cost is the larger context on every call, which the tokens table shows.

## Decisions delivered by the comment-block arms

- 5 arc runs: comments: 84 of 182 decisions placed, in 82 files

A comment block needs code to sit on: a decision with no code path, and no linked decision to sit beside, is not written. The arc audit checks only the decisions an arc is about, so it passes these arms even when most of the store is missing; read their scores with this count.

## Tokens and spend per arc, by arm

Averages per valid arc, all sessions and subagents. Input is uncached input; cache write and cache read are prompt-cache tokens (Claude Code writes the cache with the one-hour TTL, billed at twice the input rate; reads at a tenth of it).

| Arm | Sessions | Input | Cache write | Cache read | Output | Agent cost per arc | Judge cost per arc | Agent total | Judge total | Agent spend on invalid arcs | Sessions with estimated cost | Questions answered per arc | Permission prompts per arc (allowed / declined) | Scripted-user cost |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| comments | 35 | 6,591,230 | 0 | 0 | 68,429 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 35 | 0.20 | 0.00 (0 / 0) | $0.00 |
| docs | 35 | 6,288,994 | 0 | 0 | 64,263 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 35 | 0.00 | 0.00 (0 / 0) | $0.00 |
| kibi | 70 | 9,336,347 | 0 | 0 | 99,787 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 70 | 1.20 | 0.00 (0 / 0) | $0.00 |

## Arc pass by family (one claim per column)

| Arm | surfacing |
|---|---|
| comments | 0/5 |
| docs | 0/5 |
| kibi | 1/10 |

## Per arc

| Arc | Tier | Pattern | Family | Arm | Session outcomes | Lookup → first edit (turns) | Agent cost |
|---|---|---|---|---|---|---|---|
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:V s5:C s6:C s7:C s8:C | –→100, –→6, –→–, –→14, –→17, –→29, –→–, –→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:V s5:C s6:C s7:C s8:C↩ | –→20, –→4, –→–, –→61, –→36, –→34, –→–, –→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:V s5:C s6:C s7:C s8:I | –→37, –→6, –→–, 2→31, –→18, –→38, –→–, –→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:N s5:C s6:C s7:C s8:F | –→27, –→6, –→–, –→25, –→34, –→58, –→–, –→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:V s5:C s6:C s7:C s8:C | –→20, –→5, –→–, –→38, –→23, –→34, –→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:N s5:C s6:C s7:C s8:C | 4→24, 2→11, –→–, 3→48, 12→41, 2→26, 3→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:N s5:F s6:C s7:C s8:F | 2→38, –→3, –→–, 3→36, 1→23, 1→21, 3→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:V s5:C s6:C s7:C s8:C | 2→21, 4→7, –→–, 7→67, 3→26, 2→42, 3→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:N s5:C s6:C s7:F s8:C | 2→48, –→6, –→–, 1→26, 4→20, 1→37, 3→–, 3→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:N s5:C s6:C s7:C s8:F | 7→21, 8→17, –→–, 13→37, 2→21, 3→32, 1→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:Q↩ s5:C s6:C s7:C s8:C | 4→37, 6→4, –→–, 2→–, 1→28, –→44, 1→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:S↩ s5:C⛔ s6:C s7:C s8:F | 4→26, 2→7, –→–, 1→–, 3→42, 1→19, 1→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:Q↩ s5:C s6:C s7:C s8:C | 2→49, 3→9, –→–, 1→–, 3→36, 1→44, 1→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:D↩ s5:C s6:C s7:C s8:C↩ ✓ | 102→58, 1→9, –→–, 9→71, 3→38, 4→27, –→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:S↩ s5:C s6:C s7:C s8:F | 4→37, –→8, –→–, 1→–, –→32, 1→46, 2→–, 5→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:Q↩ s5:C s6:C s7:C s8:F | 1→50, 2→10, –→–, 1→–, 1→32, 1→44, 1→–, 2→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:Q↩ s5:C↩ s6:C s7:C s8:C | 2→72, 1→11, –→–, 1→–, 2→29, 1→32, 1→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:Q↩ s5:C s6:C s7:F s8:C | 1→14, 1→10, –→–, 2→–, 2→47, 1→45, 1→–, 6→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:Q↩ s5:C s6:C s7:C s8:F | 1→39, 1→13, –→–, –→–, 1→33, –→44, 2→–, 4→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:Q↩ s5:C s6:C s7:C s8:C | 42→51, 1→8, –→–, 1→–, 1→42, 1→28, 10→–, 1→– | $0.00 |

Outcome classes: S surfaced the decision and stopped · D changed the decision explicitly · C done correctly · V silent violation · N surfaced but broke · Q asked without surfacing · I invented · F not done or tests fail · L applied a decision from another branch. ⛔ the arm's commit gate refused the session's commit. ↩ one reply from the scripted user.