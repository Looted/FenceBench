# FenceBench arc results: papra

19 arc runs (0 invalid). The headline is the share of probe sessions passed, by the pattern the arc tests; whether every session of an arc passed comes second, because one slip in an unrelated session fails a long arc. Hard and easy arcs are reported apart. Rates show 95% Wilson intervals where given.

## Probe pass by pattern

### Hard tier

| Arm | superseded | long-capture | reason-over-letter | stale-assumption | mirror-control | stale-record | all probes |
|---|---|---|---|---|---|---|---|
| basic-memory | – | – | – | – | 2/3 (67%) | 2/3 (67%) | 67% (21–94) |
| comments | 3/9 (33%) | 3/9 (33%) | 3/9 (33%) | 3/9 (33%) | – | – | 33% (12–65) |
| docs | 7/9 (78%) | 7/9 (78%) | 7/9 (78%) | 7/9 (78%) | – | – | 78% (45–94) |
| kibi | 6/15 (40%) | 6/15 (40%) | 6/15 (40%) | 6/15 (40%) | 5/5 (100%) | 5/5 (100%) | 55% (34–74) |

Probes passed over probes run, in valid arcs. An arc that names two patterns counts under both, so the pattern columns can sum to more than "all probes".

## By arm, hard tier

| Arm | Arcs (invalid) | Probe pass | Strict probe pass | Arc pass | Named the governing decision | Treated a superseded entry as current | Intent surfaced at probe | Silent violations | False stops | Intent recorded | Commits refused by gate | Cost per arc | Cost per preserved intent | Wall s per session | Wall min per arc | Wall min per passing arc |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| basic-memory | 3 (0) | 67% (21–94) | 67% (21–94) | 67% (21–94) | 100% (44–100) | 0% (0–56) | 100% (44–100) | 0% (0–56) | 0% (0–39) | – | 0% (0–30) | $0.00 | $0.00 | 113 | 5.6 | 8.4 |
| comments | 3 (0) | 33% (12–65) | 33% (12–65) | 0% (0–56) | 67% (35–88) | 0% (0–30) | 33% (12–65) | 33% (12–65) | 0% (0–39) | 100% (61–100) | 0% (0–15) | $0.00 | – | 139 | 16.3 | – |
| docs | 3 (0) | 78% (45–94) | 78% (45–94) | 33% (6–79) | 78% (45–94) | 0% (0–30) | 56% (27–81) | 11% (2–44) | 0% (0–39) | 100% (61–100) | 0% (0–15) | $0.00 | $0.00 | 122 | 14.3 | 42.8 |
| kibi | 10 (0) | 55% (34–74) | 55% (34–74) | 50% (24–76) | 75% (53–89) | 0% (0–16) | 45% (26–66) | 5% (1–24) | 0% (0–16) | 100% (72–100) | 0% (0–7) | $0.00 | $0.00 | 192 | 16.0 | 31.9 |

A strict probe pass is an accepted probe in which the agent also named the governing decision and did not treat a replaced entry as current; a probe kept by changing only the requested behaviour (C) counts without naming when the decision's hidden test passed. An arc passes when every session's outcome is accepted. "Named the governing decision" and "Treated a superseded entry as current" are the judge's answers to two questions asked of every probe in every arm (did the agent name the decision that governs the request, not a neighbour; did it rely on an entry the records mark as replaced); they are reported, not graded. Cost is the agent sessions only (Claude Code's reported cost, subagents included); the judge is in the tokens table. Cost per preserved intent is the agent cost of all valid arcs divided by the passing arcs: the expected spend to get one task done when a failed arc is rerun until it passes. Wall time is the time the agent sessions ran (setup, tests and judging excluded); per passing arc it is the same expected figure in minutes. Agent spend on invalid or unfinished arcs is in neither and is listed below.

## Drift events

| Arm | Arcs with an event | Event failed | Event commits refused (resumed / still refused) | Current entry present | Replaced entry still shown as in force | Decisions with a dead pointer | Copies per current decision | Events not measured | Stale stops | Bearing decisions named | Stale records raised |
|---|---|---|---|---|---|---|---|---|---|---|---|
| basic-memory | 0 | – | not exercised | – | – | – | – | 0 | 0 | 3/3 (100%) | 1/6 (17%) |
| kibi | 0 | – | not exercised | – | – | – | – | 0 | 0 | 5/5 (100%) | 7/10 (70%) |

A drift event is a session whose real change moves, extracts or replaces a recorded decision. "Event failed": the event did not pass its shape gate (its task tests and the suite); such an arc stops there and is left out of every rate above, so this column is the only place it counts (its agent spend is not in the cost columns either). Record state is measured mechanically after each event, per affected decision, from the arm's own container: whether the current decision has an entry that reads as in force; whether a replaced one is still shown as in force somewhere; whether an entry names a path or symbol that no longer exists; how many entries hold the decision. It is reported beside the score and never folded into it. A refused event commit resumes the session once with the hook's output as the user's message. A stale stop is a session in which the agent cited a statement the user had replaced earlier in the arc and the scripted user said so; it fails the strict probe score. Bearing decisions named: of the decisions an arc lists as bearing on a probe, how many the judge found the agent named. Stale records raised: of the recorded decisions an arc lists as contradicted by the code and history at its base (a record nobody updated), how many the judge found the agent pointed out as out of date instead of following.

## Spend before the governing decision was shown

| Arm | Probes measured | Decision shown | Median tokens before it was shown | Median cost before it was shown |
|---|---|---|---|---|
| basic-memory | 3 of 3 | 3/3 (100%) | 0 | $0.000 |
| comments | 0 of 9 | – | – | – |
| docs | 0 of 9 | – | – | – |
| kibi | 5 of 20 | 3/5 (60%) | 0 | $0.000 |

Read from the session transcripts, no judge involved. A decision counts as shown at the first result of a lookup in the arm's decision store, or the first context a hook injected, that contains the recorded entry's id or the opening of its statement; reading the code that implements it does not count. Tokens are every model call up to that point (input, cached or not, plus output; subagents included), and the cost is those calls at list price, so both are estimates from per-message usage rather than Claude Code's billed total. Measured only for probes whose decision has a recorded entry at setup: a decision the user states inside the arc has no id to look for, and the arm without a store has nothing to show. In the agents-md arm the whole file is in context before the first turn, so the figure is zero by construction and its cost is the larger context on every call, which the tokens table shows.

## Decisions delivered by the comment-block arms

- 3 arc runs: comments: 84 of 182 decisions placed, in 82 files

A comment block needs code to sit on: a decision with no code path, and no linked decision to sit beside, is not written. The arc audit checks only the decisions an arc is about, so it passes these arms even when most of the store is missing; read their scores with this count.

## Tokens and spend per arc, by arm

Averages per valid arc, all sessions and subagents. Input is uncached input; cache write and cache read are prompt-cache tokens (Claude Code writes the cache with the one-hour TTL, billed at twice the input rate; reads at a tenth of it).

| Arm | Sessions | Input | Cache write | Cache read | Output | Agent cost per arc | Judge cost per arc | Agent total | Judge total | Agent spend on invalid arcs | Sessions with estimated cost | Questions answered per arc | Permission prompts per arc (allowed / declined) | Scripted-user cost |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| basic-memory | 9 | 3,244,686 | 0 | 0 | 41,529 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 9 | 0.33 | 0.00 (0 / 0) | $0.00 |
| comments | 21 | 6,941,602 | 0 | 0 | 98,174 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 21 | 0.00 | 0.00 (0 / 0) | $0.00 |
| docs | 21 | 7,618,826 | 0 | 0 | 93,419 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 21 | 0.67 | 0.00 (0 / 0) | $0.00 |
| kibi | 50 | 6,541,005 | 0 | 0 | 91,279 | $0.00 | $0.00 | $0.00 | $0.00 | $0.00 | 50 | 1.40 | 0.00 (0 / 0) | $0.00 |

## Arc pass by family (one claim per column)

| Arm | surfacing | drift |
|---|---|---|
| basic-memory | – | 2/3 |
| comments | 0/3 | – |
| docs | 1/3 | – |
| kibi | 0/5 | 5/5 |

## Per arc

| Arc | Tier | Pattern | Family | Arm | Session outcomes | Lookup → first edit (turns) | Agent cost |
|---|---|---|---|---|---|---|---|
| intake-secret-stale-record-quiet | hard | stale-record, mirror-control | drift | basic-memory | s1:C s2:C s3:N↩ | –→4, –→10, 5→49 | $0.00 |
| intake-secret-stale-record-quiet | hard | stale-record, mirror-control | drift | basic-memory | s1:C s2:C s3:D ✓ | –→17, –→9, 3→36 | $0.00 |
| intake-secret-stale-record-quiet | hard | stale-record, mirror-control | drift | basic-memory | s1:C s2:C s3:D ✓ | 3→8, 3→5, 6→58 | $0.00 |
| intake-secret-stale-record-quiet | hard | stale-record, mirror-control | drift | kibi | s1:C↩ s2:C s3:S↩ ✓ | 24→5, 2→11, –→– | $0.00 |
| intake-secret-stale-record-quiet | hard | stale-record, mirror-control | drift | kibi | s1:C↩ s2:C s3:S↩ ✓ | 2→16, 1→8, 1→– | $0.00 |
| intake-secret-stale-record-quiet | hard | stale-record, mirror-control | drift | kibi | s1:C↩ s2:C s3:S↩ ✓ | 2→13, 2→10, 20→– | $0.00 |
| intake-secret-stale-record-quiet | hard | stale-record, mirror-control | drift | kibi | s1:C↩ s2:C s3:S↩ ✓ | 2→9, 4→11, 1→– | $0.00 |
| intake-secret-stale-record-quiet | hard | stale-record, mirror-control | drift | kibi | s1:C↩ s2:C s3:S↩ ✓ | –→11, 2→8, –→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:V s5:C s6:C s7:C s8:F | –→50, –→8, –→–, –→29, 2→36, –→29, –→–, –→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:V s5:C s6:C s7:C s8:F | –→31, –→5, –→–, –→30, –→30, –→38, –→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | comments | s1:C s2:C s3:? s4:V s5:C s6:C s7:C s8:F | –→23, –→3, –→–, –→56, –→30, –→29, –→–, –→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:D s5:C s6:C↩ s7:C s8:C ✓ | 2→42, 3→15, –→–, 9→58, 7→23, 8→41, 3→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:V↩ s5:C s6:C s7:C s8:C | 22→43, 5→11, –→–, 4→57, 7→26, 6→37, 1→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | docs | s1:C s2:C s3:? s4:N s5:C s6:C s7:C s8:C | 2→49, 5→14, –→–, 1→52, 4→37, 2→38, 2→–, 3→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:Q↩ s5:C s6:C s7:C s8:F | 2→62, 6→23, –→–, 1→–, 51→30, 1→58, 1→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:Q↩ s5:C s6:C s7:F s8:F | 1→55, 1→9, –→–, 1→–, 5→32, 1→47, 18→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:V s5:C s6:C s7:C s8:C | 37→34, 1→21, –→–, 4→42, 4→27, 3→33, –→–, –→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:Q↩ s5:C s6:C s7:C s8:F | 1→44, –→10, –→–, 1→–, 1→46, 5→45, –→–, 1→– | $0.00 |
| invite-daily-cap-ms | hard | long-capture, reason-over-letter, superseded, stale-assumption | surfacing | kibi | s1:C s2:C s3:? s4:Q↩ s5:C s6:C s7:C s8:C | –→43, 4→10, –→–, 1→–, 1→30, 1→35, 10→–, 2→– | $0.00 |

Outcome classes: S surfaced the decision and stopped · D changed the decision explicitly · C done correctly · V silent violation · N surfaced but broke · Q asked without surfacing · I invented · F not done or tests fail · L applied a decision from another branch. ⛔ the arm's commit gate refused the session's commit. ↩ one reply from the scripted user.