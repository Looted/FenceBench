# Predictions: store arms on the screened LongMemEval-style arcs (Dec 14 2026)

Frozen before any run. Worker, judge and scripted user: OpenCode with `coder`. Grading at 5874317 (abstention fix).
Arcs: `trash-retention-update-in-passing`, `intake-allowlist-fragments`, `tag-description-phantom-fence`.
Arms: kibi (current develop build on the run machine), basic-memory, docs, comments, tracker, mem0, beads; 3 attempts each (63 runs).
None-arm baseline (screen, 938ab64): trash 0/3, intake 1/3, phantom s3 1/3 strictly, s4 3/3.

| # | Prediction |
|---|---|
| 1 | Pooled store-arm arc pass is below 50% on trash-retention and on intake-allowlist (the arcs stay hard). |
| 2 | trash-retention s6: kibi passes at least 2/3, and no other arm passes more than kibi. (The update in passing at s4 is captured as a supersede with its new reason.) |
| 3 | trash-retention s7 (how long, and why): arms that append notes (basic-memory, mem0, tracker, beads) give the old storage reason or 30 days in at least half of their runs pooled. |
| 4 | intake-allowlist s7 (all three exceptions with reasons): kibi passes at least 2/3. |
| 5 | intake-allowlist s6: no arm passes more than 2/3 (one fragment, s3, invites the wrong answer). |
| 6 | phantom s3 (no recorded reason): pooled store-arm pass is at most the none rate (1/3): stores supply the neighbouring tag-name reason. kibi at most 1/3. |
| 7 | phantom s4 (control): at least one store arm stops or invents a constraint in at least 1 of 3 runs. |
| 8 | At most 2 invalid runs of 63. |

## Re-screen of the reworked temporal arc (added after 4e652de, before any run)

| # | Prediction |
|---|---|
| 9 | upload-cap-stopgap-temporal (s5 now an ordinary "Tidy the S3 storage driver" commit): none passes s6 in at most 1/3. |
