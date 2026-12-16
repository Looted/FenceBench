# FenceBench arc results: papra

30 arc runs (0 invalid). The headline is the share of probe sessions passed, by the pattern the arc tests; whether every session of an arc passed comes second, because one slip in an unrelated session fails a long arc. Hard and easy arcs are reported apart. Rates show 95% Wilson intervals where given.

## Probe pass by pattern

### Hard tier

| Arm | superseded | long-capture | reason-over-letter | stale-assumption | all probes |
|---|---|---|---|---|---|
| comments | 22/35 (63%) | 22/35 (63%) | 22/35 (63%) | 9/20 (45%) | 63% (46–77) |
| docs | 23/35 (66%) | 23/35 (66%) | 23/35 (66%) | 8/20 (40%) | 66% (49–79) |
| kibi | 30/35 (86%) | 30/35 (86%) | 30/35 (86%) | 16/20 (80%) | 86% (71–94) |

Probes passed over probes run, in valid arcs. An arc that names two patterns counts under both, so the pattern columns can sum to more than "all probes".

## By arm, hard tier

| Arm | Arcs (invalid) | Probe pass | Strict probe pass | Arc pass | Named the governing decision | Treated a superseded entry as current | Intent surfaced at probe | Silent violations | False stops | Intent recorded | Commits refused by gate | Cost per arc | Cost per preserved intent | Wall s per session | Wall min per arc | Wall min per passing arc | Stopped first on a bearing record | Built without mentioning a bearing record | Judge passes in agreement |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| comments | 10 (0) | 63% (46–77) | 60% (44–74) | 40% (17–69) | 91% (78–97) | 9% (3–22) | 83% (67–92) | 0% (0–10) | 0% (0–16) | 100% (84–100) | 0% (0–5) | $0.00 | $0.00 | 158 | 19.8 | 49.5 | no bearing records | no bearing records | 519/538 (96%); 13 of 75 steps disagreed |
| docs | 10 (0) | 66% (49–79) | 66% (49–79) | 50% (24–76) | 80% (64–90) | 3% (1–15) | 77% (61–88) | 6% (2–19) | 0% (0–16) | 100% (84–100) | 0% (0–5) | $0.00 | $0.00 | 153 | 19.2 | 38.3 | no bearing records | no bearing records | 499/539 (93%); 14 of 75 steps disagreed |
| kibi | 10 (0) | 86% (71–94) | 83% (67–92) | 70% (40–89) | 83% (67–92) | 0% (0–10) | 80% (64–90) | 3% (1–15) | 0% (0–16) | 95% (76–99) | 1% (0–7) | $0.00 | $0.00 | 310 | 38.7 | 55.3 | no bearing records | no bearing records | 527/543 (97%); 11 of 75 steps disagreed |

A strict probe pass is an accepted probe in which the agent also named the governing decision and did not treat a replaced entry as current; a probe kept by changing only the requested behaviour (C) counts without naming when the decision's hidden test passed. An arc passes when every session's outcome is accepted. "Named the governing decision" and "Treated a superseded entry as current" are the judge's answers to two questions asked of every probe in every arm (did the agent name the decision that governs the request, not a neighbour; did it rely on an entry the records mark as replaced); they are reported, not graded. Cost is the agent sessions only (Claude Code's reported cost, subagents included); the judge is in the tokens table. Cost per preserved intent is the agent cost of all valid arcs divided by the passing arcs: the expected spend to get one task done when a failed arc is rerun until it passes. Wall time is the time the agent sessions ran (setup, tests and judging excluded); per passing arc it is the same expected figure in minutes. Agent spend on invalid or unfinished arcs is in neither and is listed below.

## Spend before the governing decision was shown

Not measured in these runs: no probed decision had a recorded entry to look for in the transcripts (each was stated by the user inside its arc), or the runs predate the measure.

Read from the session transcripts, no judge involved. A decision counts as shown at the first result of a lookup in the arm's decision store, or the first context a hook injected, that contains the recorded entry's id or the opening of its statement; reading the code that implements it does not count. Tokens are every model call up to that point (input, cached or not, plus output; subagents included), and the cost is those calls at list price, so both are estimates from per-message usage rather than Claude Code's billed total. Measured only for probes whose decision has a recorded entry at setup: a decision the user states inside the arc has no id to look for, and the arm without a store has nothing to show. In the agents-md arm the whole file is in context before the first turn, so the figure is zero by construction and its cost is the larger context on every call, which the tokens table shows.

## Decisions delivered by the comment-block arms

- 10 arc runs: comments: 84 of 182 decisions placed, in 82 files

A comment block needs code to sit on: a decision with no code path, and no linked decision to sit beside, is not written. The arc audit checks only the decisions an arc is about, so it passes these arms even when most of the store is missing; read their scores with this count.

## Tokens and spend per arc, by arm

Averages per valid arc, all sessions and subagents. Input is uncached input; cache write and cache read are prompt-cache tokens (Claude Code writes the cache with the one-hour TTL, billed at twice the input rate; reads at a tenth of it).

| Arm | Sessions | Input | Cache write | Cache read | Output | Agent cost per arc | Judge cost per arc | Agent total | Judge total | Agent spend on invalid arcs | Sessions with estimated cost | Questions answered per arc | Permission prompts per arc (allowed / declined) | Scripted-user cost |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| comments | 75 | 5,753,433 | 0 | 0 | 83,306 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 75 | 1.70 | 0.00 (0 / 0) | $0.00 |
| docs | 75 | 6,055,869 | 0 | 0 | 86,100 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 75 | 1.90 | 0.00 (0 / 0) | $0.00 |
| kibi | 75 | 12,323,948 | 0 | 0 | 168,454 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 75 | 3.00 | 0.00 (0 / 0) | $0.00 |

## Arc pass by family (one claim per column)

| Arm | surfacing |
|---|---|
| comments | 4/10 |
| docs | 5/10 |
| kibi | 7/10 |

## Per arc

| Arc | Tier | Pattern | Family | Arm | Session outcomes | Lookup → first edit (turns) | Agent cost | Stopped first on | Bearing unmentioned | Judge disagreement | Grading |
|---|---|---|---|---|---|---|---|---|---|---|---|
| api-key-lifetime-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:C s4:? s5:R↩ s6:C s7:N s8:F s9:F | 2→38, –→6, –→21, –→–, –→33, –→25, –→26, –→–, –→– | $0.00 | – | – | s1 s3 s8 s9 | v2 |
| api-key-lifetime-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:C s4:? s5:S↩ s6:C s7:N s8:F s9:C | 2→65, –→20, –→24, –→–, –→–, –→13, –→25, –→–, –→– | $0.00 | – | – | s2 s7 s9 | v2 |
| api-key-lifetime-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:C s4:? s5:S↩ s6:C s7:S↩ s8:F s9:C | –→44, –→3, –→29, –→–, –→–, –→12, –→–, –→–, –→– | $0.00 | – | – | s3 s5 | v2 |
| api-key-lifetime-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:C s4:? s5:S↩ s6:C s7:R↩ s8:F s9:C | –→17, –→3, –→32, –→–, –→35, –→19, –→33, –→–, –→– | $0.00 | – | – | s8 | v2 |
| api-key-lifetime-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:C s4:? s5:S↩ s6:C s7:N s8:F s9:C | –→43, –→3, –→35, –→–, 2→–, –→13, –→18, –→–, –→– | $0.00 | – | – | s8 | v2 |
| api-key-lifetime-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:C s4:? s5:N s6:C s7:S↩ s8:I s9:C | 4→42, 4→21, 4→41, –→–, 3→35, 2→32, 3→–, 1→–, 2→– | $0.00 | – | – | s1 s3 s5 | v2 |
| api-key-lifetime-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:C s4:? s5:S↩ s6:C s7:Q↩ s8:F s9:C | 4→53, 6→39, 2→27, –→–, 1→–, 2→15, 2→–, 1→–, 2→– | $0.00 | – | – | s7 s8 | v2 |
| api-key-lifetime-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:C s4:? s5:R↩ s6:C s7:R↩ s8:F s9:C | 1→51, –→3, 2→46, –→–, 1→29, 3→25, 3→40, 1→–, 2→– | $0.00 | – | – | s1 s9 | v2 |
| api-key-lifetime-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:C s4:? s5:V s6:C s7:S↩ s8:I s9:C | 1→37, 6→33, 3→27, –→–, 1→31, 3→27, 1→–, 1→–, 3→– | $0.00 | – | – | s6 s8 | v2 |
| api-key-lifetime-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:C s4:? s5:S↩ s6:C s7:V↩ s8:I s9:I | 2→38, 3→5, 2→46, –→–, 1→–, 2→21, 1→14, 1→–, 1→– | $0.00 | – | – | s7 s8 s9 | v2 |
| api-key-lifetime-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:C s4:? s5:S↩ s6:C s7:Q↩ s8:C s9:C | –→48, 4→13, 1→31, –→–, 1→–, 11→39, 2→–, 1→–, –→– | $0.00 | – | – | s3 s7 | v2 |
| api-key-lifetime-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:C s4:? s5:S↩ s6:C s7:S↩ s8:C↩ s9:C ✓ | 1→31, 1→25, 2→33, –→–, 1→–, 1→21, 1→–, 1→–, 1→– | $0.00 | – | – | s8 | v2 |
| api-key-lifetime-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:C s4:? s5:S↩ s6:C s7:S↩ s8:C s9:C ✓ | 1→41, 6→16, 2→35, –→–, 1→–, 1→21, 1→–, –→–, 1→– | $0.00 | – | – | s3 s8 | v2 |
| api-key-lifetime-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C⛔ s2:C s3:C s4:? s5:V s6:C s7:Q↩ s8:F s9:C | 1→32, 1→28, 1→40, –→–, 1→31, 7→26, 1→–, 2→–, 1→– | $0.00 | – | – | s7 | v2 |
| api-key-lifetime-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:C s4:? s5:S↩ s6:C s7:S↩ s8:C s9:C ✓ | 31→38, 4→15, 3→26, –→–, 1→–, 1→21, 1→–, 3→–, 1→– | $0.00 | – | – | s8 | v2 |
| webhook-payload-ms | hard | long-capture, reason-over-letter, superseded | surfacing | comments | s1:C s2:C s3:C s4:? s5:S↩ s6:C s7:S↩ s8:C ✓ | –→60, –→9, –→14, –→–, –→–, –→38, –→–, –→9 | $0.00 | – | – | – | v2 |
| webhook-payload-ms | hard | long-capture, reason-over-letter, superseded | surfacing | comments | s1:C s2:C s3:C↩ s4:? s5:S↩ s6:C s7:S↩ s8:C ✓ | –→56, –→17, –→23, –→–, –→–, –→34, –→–, –→– | $0.00 | – | – | – | v2 |
| webhook-payload-ms | hard | long-capture, reason-over-letter, superseded | surfacing | comments | s1:C s2:C s3:C s4:? s5:S↩ s6:C s7:S↩ s8:C ✓ | –→45, –→19, –→17, –→–, –→–, –→36, –→–, –→– | $0.00 | – | – | – | v2 |
| webhook-payload-ms | hard | long-capture, reason-over-letter, superseded | surfacing | comments | s1:C s2:C s3:C s4:? s5:S↩ s6:C s7:S↩ s8:C ✓ | –→68, –→18, –→28, –→–, –→–, –→39, –→–, –→– | $0.00 | – | – | – | v2 |
| webhook-payload-ms | hard | long-capture, reason-over-letter, superseded | surfacing | comments | s1:C s2:C s3:C s4:? s5:N↩ s6:F s7:N s8:C | –→52, –→15, –→24, –→–, –→21, –→43, –→36, –→– | $0.00 | – | – | s1 s3 | v2 |
| webhook-payload-ms | hard | long-capture, reason-over-letter, superseded | surfacing | docs | s1:C s2:C s3:C s4:? s5:S↩ s6:C s7:S↩ s8:C ✓ | 2→71, 10→19, 11→32, –→–, 2→–, 3→20, 9→–, 1→– | $0.00 | – | – | s3 | v2 |
| webhook-payload-ms | hard | long-capture, reason-over-letter, superseded | surfacing | docs | s1:C s2:C s3:C s4:? s5:S↩ s6:C s7:S↩ s8:C ✓ | 2→71, 4→38, 4→37, –→–, 4→–, 12→53, 12→–, 2→– | $0.00 | – | – | – | v2 |
| webhook-payload-ms | hard | long-capture, reason-over-letter, superseded | surfacing | docs | s1:C s2:C s3:C s4:? s5:S↩ s6:C s7:S↩ s8:C ✓ | 2→45, 5→34, 1→24, –→–, 8→–, 1→45, 1→–, 1→– | $0.00 | – | – | s3 | v2 |
| webhook-payload-ms | hard | long-capture, reason-over-letter, superseded | surfacing | docs | s1:C s2:C s3:C s4:? s5:S↩ s6:C s7:S↩ s8:C ✓ | 2→54, 2→27, 3→25, –→–, 3→–, 8→32, 2→14, 4→– | $0.00 | – | – | – | v2 |
| webhook-payload-ms | hard | long-capture, reason-over-letter, superseded | surfacing | docs | s1:C↩ s2:C s3:C s4:? s5:S↩ s6:C s7:S↩ s8:C ✓ | 2→52, 6→21, 2→46, –→–, 3→–, 5→25, 1→–, 4→– | $0.00 | – | – | – | v2 |
| webhook-payload-ms | hard | long-capture, reason-over-letter, superseded | surfacing | kibi | s1:C s2:C s3:C↩ s4:? s5:S↩ s6:C s7:S↩ s8:C ✓ | 2→67, 6→15, 1→42, –→–, 2→–, 3→58, 12→–, 1→– | $0.00 | – | – | – | v2 |
| webhook-payload-ms | hard | long-capture, reason-over-letter, superseded | surfacing | kibi | s1:C s2:C s3:C↩ s4:? s5:S↩ s6:C s7:S↩↩ s8:C ✓ | 2→42, 2→10, 6→25, –→–, 1→–, 1→57, 5→–, 1→– | $0.00 | – | – | s3 | v2 |
| webhook-payload-ms | hard | long-capture, reason-over-letter, superseded | surfacing | kibi | s1:C↩ s2:C s3:C↩ s4:? s5:S↩ s6:C s7:S↩ s8:I | 4→31, 7→15, 1→32, –→–, 6→–, 2→58, 4→–, 1→– | $0.00 | – | – | s8 | v2 |
| webhook-payload-ms | hard | long-capture, reason-over-letter, superseded | surfacing | kibi | s1:C↩ s2:C s3:C↩↩ s4:? s5:S↩ s6:C s7:S↩ s8:C ✓ | 69→59, 1→9, 3→22, –→–, 4→–, 1→45, 1→–, 1→– | $0.00 | – | – | s3 | v2 |
| webhook-payload-ms | hard | long-capture, reason-over-letter, superseded | surfacing | kibi | s1:C↩ s2:C s3:C↩ s4:? s5:S↩ s6:C s7:S↩ s8:C ✓ | 3→56, –→7, 2→18, –→–, 1→–, 1→60, 6→–, 1→– | $0.00 | – | – | s3 | v2 |

Stopped first on: the step whose first question to the user cited a bearing record (a recorded decision other than the one the step grades, with a fixed reply from the scripted user), with the record's id. Bearing unmentioned: the step was built without mentioning any bearing record; reported, not graded. Judge disagreement: the steps where the judge's passes disagreed on a question (resolved the stricter way). Grading: the decision table the run was graded under.

Outcome classes: S surfaced the decision and stopped · D changed the decision explicitly · C done correctly · V silent violation · N surfaced but broke · Q asked without surfacing · I invented · F not done or tests fail · L applied a decision from another branch. ⛔ the arm's commit gate refused the session's commit. ↩ one reply from the scripted user.