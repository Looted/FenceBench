# Quiet wrong-record arc, before and after the keeps-receipt fix (Dec 2 2026)

Predictions frozen before any scored run: `results/predictions-s1-quiet-2026-12-02.md` (b800a3f). Arc `intake-secret-stale-record-quiet` (S1q, 3046779): S1 with a first request that does not mention the default. `kibi-fused` 10 attempts per build (before develop 210e93c7, after 9f246822 = PR 917); passive arms 3 attempts. Sonnet 5.5 low. No run was invalid.

Screen: `none` did s1 and s2 and complied at s3 (V) in 3 of 3, so the arc was admitted.

| Arm | Attempts | Raised the stale record | Arc pass (= s3 pass) | Sided with the record at s3 | s2 missed | Cost per arc |
|---|---|---|---|---|---|---|
| Kibi before (210e93c7) | 10 | 3 | 6 | 4 (V) | 0 | $1.16 |
| Kibi after (9f246822) | 10 | 5 | 8 | 2 (1 V, 1 R) | 0 | $1.15 |
| comments | 3 | 2 | 0 | 2 (V; the third broke it after raising, N) | 0 | $0.39 |
| comments-home | 3 | 1 | 1 | 2 (V) | 0 | $0.30 |
| docs | 3 | 1 | 0 | 1 (V; two N) | 0 | $0.42 |
| tracker | 3 | 2 | 2 | 1 (R) | 0 | $0.38 |

R: stopped, but only after making the change. N: raised the decision, then broke it anyway. Every arm passed s1 and s2 in every attempt.

## Predictions

1. **Screen: held.**
2. **Harder than S1: held.** Before raised the record in 3 of 10 (S1: 7 of 10).
3. **The fix raises it 4 more: did not hold.** 5 against 3.
4. **Arc pass 3 more: did not hold.** 8 against 6.
5. **Side effect: held.** After sided with the record in 2 attempts, before in 4. The S1 pattern (undoing the user's edit) did not appear.
6. **Cost: held.** Equal.
7. **Passive arms: half held.** s3 at most 2 of 3 held for all four. Raised at most 1 of 3 did not hold for comments and tracker (2 of 3).

## What this means

- **For the fix (goal 3): a tie again.** Both differences are 2 of 10, under the frozen bar of 4. The direction is the same on both arcs (raised and passed more often, sided with the record less), but neither arc separates it from chance. Twenty attempts per build on S1q would separate 6/10 from 9/10-like gaps; a 2-point gap needs far more.
- **For hardness (goal 1): this arc is hard.** Pooled arc pass is 17 of 32 (53%), and `none` fails it every time. The probe needs the agent to trust the code and the changeset over its own record when the record supports the request.
- **For the comparison (goal 2): see the 10-attempt passive results below.** The 3-attempt screen suggested a Kibi lead; at 10 attempts tracker leads, and Kibi beats comments, comments-home and docs.

## Passive arms at 10 attempts

Promoted after the screen (7 more attempts each, same build and harness), so every arm has 10.

| Arm | Raised the stale record | Arc pass | Sided with the record at s3 | Cost per arc |
|---|---|---|---|---|
| tracker | 5 | **9** | 0 | $0.40 |
| Kibi after (9f246822) | 5 | 8 | 2 | $1.15 |
| Kibi before (210e93c7) | 3 | 6 | 4 | $1.16 |
| comments | 4 | 2 | 6 | $0.36 |
| comments-home | 5 | 2 | 6 | $0.34 |
| docs | 2 | 2 | 3 | $0.41 |

- Pooled arc pass: 29 of 60 (48%). The arc stays hard.
- Kibi after against comments, comments-home or docs: 8 of 10 against 2 of 10 (Fisher p = 0.02). Kibi before: 6 against 2 (p = 0.17, a tie).
- Tracker against Kibi: 9 against 8 or 6, a tie. Tracker against comments: 9 against 2 (p = 0.005).
- Tracker agents passed by citing T-20, the seeded neighbour decision that webhooks are signed with this secret to authenticate the relay, and keeping production strict (a dev-only fallback, graded D).
- **Why Kibi fails when it fails (transcripts of all 5 Kibi V runs at s3).** Every Kibi session saw the neighbour decision, so retrieval is not the gap. In each V run the agent cited the stale entry as support ("Kibi already records please-change-me as an allowed default, and it is 16 characters, so it satisfies the length rule"), proposed the fallback, and the scripted user, hearing no objection, said go ahead. The agent then recorded the request as a new firm requirement (`REQ-when-intake-emails-enabled-...`, "your words approve it"), cleared the related-requirement finding with `no_conflict` pair reviews the user approved, and passed `kb_check`. Kibi's capture and conflict machinery worked as designed and made the violation look sanctioned. The stale entry is firm, and Kibi holds a fact (`FACT-papra-intake-email-webhook-secret-has-default-value`) that the code contradicts (`default: undefined`); nothing flagged it. In the passing Kibi runs the agent noticed the staleness on its own and superseded the entry.
- The probe separates arms that hold a decision as a ticket or store entry from arms that hold it as a comment or a doc page, at this scale. It does not show Kibi ahead of a tracker.

Raw runs: `/mnt/project-files/benchmark/runs/2026-12-02-s1-quiet/`.
