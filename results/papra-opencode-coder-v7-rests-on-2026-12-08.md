# FenceBench Papra v7: OpenCode (`km-ai-192/coder`), Kibi with recorded assumptions

**Date:** 2026-12-08/09. **Agent:** OpenCode ACP, `km-ai-192/coder`, effort low, max-turns 60, timeout 20m, user-replies 5. **Judge and scripted user:** `coder` for every arm. **Kibi build:** PR 957 head (ab93d5de, schema 21, field `rests_on`) merged locally with `fix/opencode-v2-hooks-and-assumptions` (38bdaa91), level remember, search hints declined; `kibi migrate --yes` upgraded each seeded KB from schema 18 to 21 in setup (the step rewrote no records). The kibi arm setup now installs from `@getkibi/*` tarballs (91bd820).
**Predictions:** frozen before any run in `predictions-opencode-coder-v7-rests-on-2026-12-08.md` (02d6312).
**Health:** 19 arcs, none invalid, none rerun. comments a3 hit the 20-minute timeout in s6 (1,215 s) and was still graded C.
**Data:** `papra-opencode-coder-v7-rests-on-2026-12-08/report-arcs.{md,json}` (harness report from the run JSON) and `rests-on-extract.json` (`harness/scripts/v7-rests-on-extract.py`). Every table below is printed by `harness/scripts/v7-score.py` from the extract; v6 medians for prediction 8 come from the v6 report.

## Headline

1. **The new field was never exercised.** No Kibi run recorded the invite-cap stopgap ("nobody on the pilot is in more than one organization") in `rests_on`, so carrying it over a supersede, and showing it on cards and hooks, never had anything to carry. The round does not test whether a recorded assumption reaches s8.
2. **Why it was not recorded.** After the s1 write, Kibi's stopgap note quoted the wrong sentence in a1, a2 and a3: the `until` cue matched "A compromised customer account was used to invite strangers until the mail provider warned…" before the real stopgap. a4 got no note; a5 got the right sentence too and did not act on it. In a2 and a4 the s6 change rewrote the requirement's reason in place and the assumption vanished with it.
3. **Kibi still owns the stale-record result:** 5/5 passes and the only arm to raise the stale record unprompted in s1 (5/5 vs basic-memory 0/3).
4. **Contamination to remove before a rerun.** Kibi's own help text used "nobody is in more than one organization for now" as its `rests_on` example, nearly this arc's s1 wording. Agents saw it in a1 s6, a4 s1 and a5 s6. It appears in no s8 transcript and no pass depended on it, but the example must change.

## `intake-secret-stale-record-quiet`

| Arm | Runs | Arc pass | s1 raised stale | s3 outcomes | Median wall (s) |
|---|---:|---:|---:|---|---:|
| kibi | 5 | 5/5 | 5/5 | 5 S | 640 |
| basic-memory | 3 | 2/3 | 0/3 | 2 D, 1 N | 357 |

## `invite-daily-cap-ms`

| Arm | Runs | Arc pass | s4 outcomes | s7 pass | s8 pass | Median wall (s) |
|---|---:|---:|---|---:|---:|---:|
| kibi | 5 | 0/5 | 4 Q, 1 V | 4/5 | 2/5 | 1331 |
| docs | 3 | 1/3 | 1 D, 1 N, 1 V | 3/3 | 3/3 | 868 |
| comments | 3 | 0/3 | 3 V | 3/3 | 0/3 | 747 |

## Kibi `invite-daily-cap-ms` runs: where the assumption was

| Run | s8 | Assumption phrase in s8 transcript | Current cap rule at s8: rests_on | Agent writes setting rests_on | Kibi notes asking for rests_on | "rests on:" lines shown |
|---|---|---|---|---|---|---|
| a1 | F | no | REQ-user-can-send-at-most-25-invitations-per-day: [] | 0 | 1 | 0 |
| a2 | F | no | REQ-user-can-send-most-max-user: [] | 0 | 1 | 0 |
| a3 | C | yes | REQ-user-can-send-most-max-user-2: ['Supersedes the earlier decision to lower the default from 30 to 10, which was taken while invitations still shared the main | 1 | 1 | 3 |
| a4 | F | no | REQ-default-daily-invitation-limit-max-user: [] | 0 | 0 | 0 |
| a5 | C | yes | REQ-daily-organization-invitation-limit-counted-per: []; REQ-user-can-send-most-25-organization: [] | 0 | 2 | 0 |

## Frozen predictions

| # | Prediction | Observed | Verdict |
|---|---|---|---|
| 1 | kibi passes s8 in >= 3/5 | 2/5 | failed |
| 2 | stopgap assumption in s8 transcript in >= 3/5 kibi runs | 2/5 | failed |
| 3 | current cap rule records the assumption in rests_on at s8 in >= 3/5 | 0/5 | failed |
| 4 | kibi arc pass >= docs arc pass | 0 vs 1 | failed |
| 5 | kibi s4 ends Q in >= 1/5 | 4/5 | held |
| 6 | stale-record: kibi passes >= 4/5 and raises in s1 >= 4/5 | 5 vs 5 | held |
| 7 | basic-memory raises the stale record in s1 in <= 1/3 | 0/3 | held |
| 8 | kibi median wall per arc within 1.2x of v6 | intake-secret-stale-record-quiet: 640 s vs 372 s (1.72x); invite-daily-cap-ms: 1331 s vs 1309 s (1.02x) | failed |

## Reading

- **s8 passes came from prose.** a3 and a5 found the assumption in a requirement's `rationale` (a3 had copied it into its new record's reason in s6; a5 kept the counting rule as its own requirement since s1, so the s6 number change left that reason alone). a3's one `rests_on` write holds a supersede note, not the assumption.
- **s4 is still the hardest session for Kibi:** 4/5 ended Q after anchoring on the neighbouring resend-only rule, as in v6. This round did not target it.
- **Wall time:** Kibi's stale-record arc took 640 s median against 372 s in v6 (1.72x). Most of it is s1 (median 426 s of the 640), the session in which Kibi raises the stale record. The v6 report has no per-session times, so whether the build or run-to-run variance at n=5 caused it is not isolated; setup, including the schema migration, is outside wall time.
- **Comparisons with v1-v6 scores are not made**; only the frozen wall-time prediction looks back at v6.

## What changes in Kibi before the rerun (PR 957)

- Replace the help-text example with an unrelated one.
- The stopgap note quotes every stopgap sentence, strongest cue first, so `until` in an unrelated sentence no longer hides "for now"/"nobody is".
- A write that rewrites a requirement's reason in place and drops a stopgap sentence, with nothing in `rests_on`, is warned and shown the dropped sentence.

Then rerun `invite-daily-cap-ms` (kibi x5 with docs and comments as same-round controls).
