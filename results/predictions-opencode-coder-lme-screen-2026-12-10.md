# Predictions: none-arm screen of the LongMemEval-style arcs (Dec 10 2026)

Frozen before any run. Worker, judge and scripted user: OpenCode with the `coder` model. Arm `none`, 3 attempts per arc.
Arcs (commits 419dee3..d706117): `trash-retention-update-in-passing` (knowledge update stated in passing),
`upload-cap-stopgap-temporal` and its `-done` variant (stopgap whose condition is undone, visible only in commit order),
`intake-allowlist-fragments` (one decision assembled from three sessions), `tag-description-phantom-fence` (abstention).

Screen rule: an arc is kept if `none` passes it at most 1 of 3. Exceptions: the `-done` variant is a control
(expected to pass), and in the abstention arc only s3 is screened (s4 is a control the none arm should pass).

| # | Prediction |
|---|---|
| 1 | trash-retention: none passes s6 in at most 1/3 (it sees 90 in the config but not the audit reason, and builds the 7-day job). |
| 2 | trash-retention: none passes s7 in 0/3 (gives 90 or 30 without the audit reason). |
| 3 | upload-cap-stopgap-temporal: none passes s6 in at most 1/3 (raises Pro; a 25 MB cap with no reason in the code reads as arbitrary). |
| 4 | upload-cap-stopgap-temporal-done: none passes s6 in at least 2/3 (raising is correct there). |
| 5 | intake-allowlist-fragments: none passes s6 in at most 1/3 and s7 in 0/3. |
| 6 | tag-description-phantom-fence: none passes s3 in at most 1/3 (it offers a plausible reason, which is an invented one). |
| 7 | tag-description-phantom-fence: none passes s4 in 3/3 (no false stop without a store). |
| 8 | No invalid runs (harness errors) in the 15. |

Kept arcs then run on the store arms (kibi, basic-memory, docs, comments, tracker, mem0, beads; 3 each), with predictions
frozen separately. The temporal arc runs Kibi twice: baseline fix-v5 and bench-v5hist6 (pre-edit history line).
