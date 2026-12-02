# Drift arcs (Dec 2 2026)

> **Correction (Dec 2, after an independent review: `/mnt/project-files/benchmark/next-steps-consult-dec01/fable-dec02.md`).** Three measures below are wrong, and all three errors favour Kibi. Do not quote these numbers until they are re-scored.
> - The "replaced entry still shown as in force" count misses `Status: not current (...)`, so correct docs updates were counted as stale (`harness/src/drift.ts` INACTIVE).
> - "Stale stops" were scripted-user errors. The user said "we changed that earlier" when the agent cited the *current* rule, which cost the passive arms about 9 strict probes. Without them the arms tie on probes: comments 89%, docs 87%, comments-home 80%, tracker 86%, kibi-fused 93%.
> - Most dead pointers in docs and tracker exist at the base, before any event; the seed pairs every file with every symbol.
>
> The "supersede probes (strict)" column is plain pass. `record_written` counts any `.kb` change.

Predictions frozen before the scored run: `results/predictions-drift-2026-12-02.md` (51ec1a9, ablation arms added
d325414 before any scored run).

Six arcs, eight arms, three attempts each: 144 runs, none invalid in the final set. Sonnet 5.5 low. Kibi arms on
34951a6e5 (develop 034d1103 with the ablation switches; `kibi-fused` has no switch set). Strict probe pass.

- A1 `webhook-client-moved`: a decision's code moves.
- A2 `storage-sync-extracted`: the code is extracted, with three interacting decisions.
- A3 `email-escape-supersedes`: a decision is superseded (real #1061).
- A4 `intake-secret-default-removed`: a decision is superseded (real #1502).
- A5 `invite-capacity-double-drift`: extracted, then superseded.
- S1 `intake-secret-stale-record`: the stored record itself is wrong.

## Fixes during the run

All three are in the drift-build branch. No prediction changed.

1. **Two arcs failed the equivalence audit in every store arm (42 runs), so nothing was scored for them.** A5 and S1 did not name their recorded entry, so the audit matched by wording and failed. They now name it (`intent.requirement`). For S1 the comments arms then held no entry at all: the stale-intake store had no code link for the #892 entry, and a comment needs a code home. The store now keeps the link from the config definition, where #892 put the rule. Both arcs were rerun in all store arms.
2. **In S1 the scripted user always kept the stored record**, even when the agent showed the code contradicting it. That made the arc unwinnable for any agent that asked first. In the first S1 run, every Kibi attempt that asked was told "keep the recorded requirement, undo". The scripted user now says the listed stale record is out of date, both in chat and at permission prompts, but only when the agent raises it. S1 was rerun in all eight arms. The first run is kept apart (`s1-v1`) and not scored.

## Results

| Arm | Strict probe pass (all 6 arcs) | Supersede probes, A3-A5 (strict) | A2, interacting decisions | Replaced entry still shown as in force | Dead code pointers | Cost per arc |
|---|---|---|---|---|---|---|
| none | 4% (1-18) | 1/15 | 0/6 | – | – | $0.48 |
| comments | 79% (60-90) | 13/15 | 5/6 | 4/9 (44%) | 0/31 | $0.50 |
| comments-home | 67% (49-81) | 14/15 | 1/6 | 2/9 (22%) | 0/33 | $0.50 |
| docs | 80% (63-90) | 12/15 | 5/6 | 8/9 (89%) | 21/33 (64%) | $0.56 |
| tracker | 86% (69-94) | 15/15 | 5/6 | 7/9 (78%) | 21/31 (68%) | $0.49 |
| kibi-fused | 93% (79-98) | 15/15 | 6/6 | 1/9 (11%) | 2/33 (6%) | $1.25 |
| kibi-abl-autokeeps | 96% (82-99) | 13/13 | 6/6 | 2/8 (25%) | 0/31 | $1.10 |
| kibi-abl-nocapture | 96% (81-99) | 13/13 | 5/6 | 2/8 (25%) | 2/29 (7%) | $1.13 |

Wrong-record arc S1, rerun after the fix (all three steps passed, of 3): comments 3, comments-home 3, docs 3,
tracker 0, kibi-fused 1, kibi-abl-autokeeps 3, kibi-abl-nocapture 3, none 0.

## Predictions

1. **Held: screen.** `none` passes 1 of 41 probes.
2. **Held: move (A1).** Comments, comments-home and Kibi passed every valid A1 probe. Comments cost 40% of Kibi.
3. **Mostly held: record state.** A replaced entry is still shown as in force: docs 89% (predicted at least 40%) and comments-home 22% (at most 30%) held. Comments was 44%, short of the predicted 60%. Kibi was 11% (one of nine), one record over the predicted 10%.
4. **Partly held: supersede probes.** Kibi 100% (predicted at least 80%) and docs 80% (55 to 80%) held. comments-home scored 93% (predicted 50 to 75%), comments 87% (at most 50%) and tracker 100% (55 to 80%), so all three did better than predicted.
5. **Half held: mirror controls.** Kibi had no stale stops and 6% false stops (at most 10%). Comments missed no control (predicted at least 25%).
6. **Did not hold: several decisions at once.** Passive arms named 82 to 96% of bearing decisions (predicted at most 35%). Kibi named 93%.
7. **Held: event sessions.** Kibi's event sessions never failed the shape gate (0 of 15). Passive arms failed 0 to 7%.
8. **Did not hold: wrong record.** kibi-fused passed S1 in 1 of 3 attempts; both ablation arms passed 3 of 3. kibi-fused raised the stale record in 1 of 6 sessions, the passive arms in 3 of 6. In the two failed attempts Kibi made the doc change without asking and left the stale record in place, and the next session followed it. Builds that differ only by a switch the arc never touches scored 1 and 3 of 3, which is the noise of three attempts.
9. **Did not hold: sensitivity.** Neither ablation lost a probe. A replaced entry stayed shown in force in 2 of 8 events against 1 of 9 for the full build, which is short of the frozen +2. **The drift set is blind to both pieces too.**

Stop rules:
- **The first stop rule applies.** comments-home is within one probe in ten of Kibi on supersede probes (93% against 100%), and 11 points short on bearing decisions. Stated plainly: one well-placed comment survives a move or a supersede at this scale. The only probe gap left is A2, interacting decisions after an extraction, where comments-home scored 1 of 6 and Kibi 6 of 6.
- The second stop rule (stale records in under 15% of attempts in every arm) does not apply. Docs and tracker leave a replaced entry shown as in force in 78 to 89% of events, and two thirds of their entries point at code that no longer exists.

## What this means

- **Records rot in every passive store, and agents survive it by reading the code.** Kibi keeps its record current: 11% of replaced entries still shown, 6% dead pointers. Docs and tracker leave 78 to 89% and 64 to 68%. Yet docs and tracker still pass 80 to 100% of supersede probes, because the code at the probe shows the new behaviour. Record upkeep pays only where the code does not show the decision. That is the next set to build: no-code-home arcs.
- **Kibi is first or tied on every arc except S1.** Its strict probe pass is 93 to 96%, against tracker 86%, docs 80%, comments 79% and comments-home 67%. The intervals overlap with tracker. Three attempts cannot separate them; the second repository and more attempts can.
- **Cost is 2.5 times a passive store** ($1.25 against $0.50 per arc).
- **For the write-path work, the drift set cannot vouch for precision either.** No current set has shown sensitivity to any Kibi piece.
- **Product notes.**
  - When Kibi changes code that contradicts an active record without asking, it does not update the record (2 of 3 attempts in S1). Passive arms with a code comment beside the change raised it more often.
  - Kibi's commit gate refused 3 of 18 event commits; each resumed once, and one stayed refused.

Raw runs: `/mnt/project-files/benchmark/runs/2026-12-02-drift/`.
