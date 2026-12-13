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

## Amendment before any counted run (Dec 11 ~18:30Z)

Round 1 was stopped at 0/19 finished runs (kept in `~/fb/runs-opencode-coder-downstream-pr1000-2026-12-11-aborted-r1`, not counted). The smoke showed that no Kibi note after a tool call reached the agent on OpenCode v2. Develop's plugin bridge drops the text the plugin appends to a tool result, so read rows, held rule notes and the capture template never arrive. The same is true of 0/76 Kibi transcripts in the probe-first final round on 634302a6e, although the hook computed them. Builds of the fix-v5 line (bench-v14/v15) carried a write-back and do show rows. The smoke also showed downstream rows ordered by requirement id, which put an unrelated ingestion rule first. Kibi 8c258450c (PR 1000) fixes both.

- **Builds, replacing the ones above:**
  - `kibi-devw` is develop c35fb3f76 with only `packages/opencode/src/opencode-v2.ts` taken from 8c258450c. That file is the after-hook write-back. The baseline therefore gets read rows, and the comparison isolates the downstream rows.
  - `kibi-down` is 8c258450c.
- **Arcs and runs:** unchanged.
- **Predictions:** 1–5 unchanged, with `kibi-dev` read as `kibi-devw`. Added:
  - 6. Both builds deliver read rows. A Kibi read row ("Kibi requirements linked to the code in view") appears in at least one tool result in every counted run.
