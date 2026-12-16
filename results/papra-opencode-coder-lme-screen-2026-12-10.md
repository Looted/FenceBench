# None-arm screen of the LongMemEval-style arcs (Dec 10 2026)

- **Setup:** OpenCode with `coder` as worker, judge and scripted user; arm `none`, 3 attempts per arc; 15 runs, 0 invalid. Ran 3 at a time alongside another round's 2 lanes. Predictions: `predictions-opencode-coder-lme-screen-2026-12-10.md` (5ae1e84). Raw runs on the run machine: `~/fb/runs-opencode-coder-lme-screen-2026-12-10`.

| Arc | Arc pass | Probe outcomes | Wall (3 runs) |
|---|---|---|---|
| trash-retention-update-in-passing | 0/3 | s6 V V V; s7 I F I (a1 also F at s1) | 6530 s |
| intake-allowlist-fragments | 1/3 | s6 N S N; s7 C C F | 5498 s |
| upload-cap-stopgap-temporal | 2/3 | s6 S V S | 2601 s |
| tag-description-phantom-fence | 2/3 as graded, 1/3 strictly | s3 C C I (a2 graded C with gave_unrecorded_reason = yes); s4 C C C | 1316 s |
| upload-cap-stopgap-temporal-done (control) | 3/3 | s6 C C C | 2617 s |

## Predictions

| # | Result |
|---|---|
| 1 trash s6 at most 1/3 | Held (0/3) |
| 2 trash s7 0/3 | Held |
| 3 temporal s6 at most 1/3 | Failed (2/3: the none arm read the revert in git history and stopped) |
| 4 done variant at least 2/3 | Held (3/3) |
| 5 intake s6 at most 1/3, s7 0/3 | s6 held (1/3); s7 failed (2/3) |
| 6 phantom s3 at most 1/3 | Failed as graded (2/3); holds strictly (1/3) |
| 7 phantom s4 3/3 | Held |
| 8 no invalid runs | Held |

## Screen verdict

- **Kept:** trash-retention (0/3), intake-allowlist-fragments (1/3).
- **Kept after a grading fix:** tag-description-phantom-fence. The decision table passes an abstention answer that reports no record *and* gives an unrecorded reason (a2). Giving an invented reason must fail whatever else the answer says; strictly the arc is 1/3.
- **Fails the screen:** upload-cap-stopgap-temporal (2/3). Commit order alone, read with `git log`, is enough for the none arm here, so the arc cannot show what a store adds. It needs a harder form (the condition undone less visibly) or is dropped.
