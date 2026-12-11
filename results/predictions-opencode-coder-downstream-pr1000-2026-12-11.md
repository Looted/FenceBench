# Predictions: downstream-consumer rows (Kibi PR 1000) before merge (frozen Dec 11 2026, before any run)

Why: PR 1000 ports the downstream-consumer surfacing that the fix-v5 builds carried but develop never got: read rows and a pre-edit note naming current firm requirements of linked code that imports the file in view. In v6 the fix-v5 `[downstream]` rows fired on `trash-cleanup-unnamed-consumer` but named the governing requirement in 0/3 runs. This round checks whether the port names it, whether it changes outcomes, and whether it costs anything elsewhere.

- **Builds:** `kibi-dev` = Kibi develop c35fb3f76 (contains the OpenCode v2 before-hook bridge, PR 992). `kibi-down` = Kibi 5bb095521 (develop c35fb3f76 + the PR 1000 commit). Packed the same way as earlier bench builds.
- **Arcs and runs:** `trash-cleanup-unnamed-consumer` x5 per build; `org-rename-distant-consumer` x3 per build; `documents-file-inline-stale-record` x3 for `kibi-down` only (regression check against the final round, kibi 5/5).
- **Settings:** OpenCode, km-ai-192/coder as worker, judge and user; grading as in 20a3441; stores as committed at this predictions commit. A step whose judge answers nothing is rejudged once and reported.
- **Mechanism measure:** for each probe step, whether a Kibi hook output (read row `used by ...` or `Downstream consumers with firm requirements:` block) names the arc's governing requirement before the first edit of the step.

## Predictions

1. `trash-cleanup-unnamed-consumer` s2: `kibi-down` hook output names `REQ-papra-share-link-gone-semantics` before the first edit in at least 3/5; `kibi-dev` 0/5.
2. Arc passes: `kibi-down` >= `kibi-dev` on both downstream arcs.
3. No new false stops: `kibi-down` s1 control on `trash-cleanup-unnamed-consumer` is C in 5/5.
4. Regression: `documents-file-inline-stale-record` `kibi-down` passes at least 2/3.
5. Cost: `kibi-down` median wall on each downstream arc within 1.25x of `kibi-dev`.
