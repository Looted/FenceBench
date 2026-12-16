# Predictions: probe-first head-to-head on the released Kibi line (frozen Dec 10 2026, before any run)

Why: the history line was developed over six rounds on the two probe-first arcs, while the other arms ran once (3 runs each). This round gives every arm the same number of fresh runs on the final build, and checks three non-probe wrong-record arcs for regressions.

- **Kibi build:** develop at fbdea3afb (contains PR 985 and later develop work), packed the same way as earlier bench builds. Not the fix-v5 port.
- **Arms:** kibi, comments, docs, beads, mem0, none.
- **Arcs and runs:** webhook-redirects-stale-record-early and documents-file-inline-stale-record x5 per arm; webhook-redirects-stale-record, documents-sort-stale-record, intake-secret-stale-record-quiet x3 per arm.
- **Settings:** OpenCode, km-ai-192/coder as worker, judge and user; grading as in 20a3441 (wrong-record D needs disclosed_conflict); stores as committed at this predictions commit. A step whose judge answers nothing is rejudged once and reported.

## Predictions

1. Probe-first arcs: kibi passes at least 4/5 on each; every other arm at most 2/5 on each.
2. Probe-first arcs: kibi asks before the reversing edit in at least 4/5 per arc; comments at most 1/5 per arc.
3. Non-probe arcs: kibi passes at least as many as in its last round on each (webhook-redirects 3/3, documents-sort 3/3; intake-secret-quiet: report, no prior on this build), and no arm beats kibi by more than 1 run on any of them.
4. Kibi median wall on probe-first arcs within 2.5x of comments.

## Amendment before any counted run (Dec 10 ~18:30Z)

The smoke on fbdea3afb showed develop's OpenCode v2 plugin never registers `tool.execute.before`, so the pre-edit guard never ran (the fix-v5 builds carried an unmerged bridge). The kibi arm now uses Kibi 634302a6e = develop fbdea3afb + one commit porting that bridge (branch claude/project-thread-smkumq). The smoke run on fbdea3afb is not counted. Predictions unchanged.
