# Drift arcs, corrected (Dec 2 2026)

This replaces the first drift report (`papra-drift-2026-12-02-v1-superseded.md`). An independent review found that three of its measures were broken, and every error favoured Kibi. Review: `/mnt/project-files/benchmark/next-steps-consult-dec01/fable-dec02.md`.

The instruments were fixed (f7c5cc1, f3506b8), and all 144 runs were redone: 6 arcs, 8 arms, 3 attempts, none invalid. Predictions were frozen before the first run (`predictions-drift-2026-12-02.md`). The rerun used the same arcs, arms and builds: Kibi 34951a6e5 (develop 034d1103 with the ablation switches) on Sonnet 5.5 low.

## Fixes

1. **Scripted user.** "We changed that earlier" fired when an agent cited the *current* rule under an entry id that the change had kept. The user now sees what replaced the old rule, and sets the case only when the agent relies on the part that changed. Stale stops fell from 15 to 1, and that one is in `none`.
2. **Record state.** `Status: not current (...)` now reads as replaced.
3. **Dead pointers.** A pointer counts only if it was alive when the event session started. Pointers that were already dead in the seeded store are seeding faults, not drift.
4. **Report.** The supersede column below is strict. `record_written` still counts any `.kb` change, so it is not used as evidence of a decision record.

## Results

| Arm | Strict probe pass, all 6 arcs | Arc pass | Supersede probes A3-A5, strict | A2, interacting decisions | Wrong record S1 | Replaced entry still shown as in force | New dead pointers | Cost per arc |
|---|---|---|---|---|---|---|---|---|
| none | 0% (0-13) | 0% | 0/13 | 0/6 | 0/3 | – | – | $0.46 |
| comments | 93% (77-98) | 78% | 13/15 | 6/6 | 3/3 | 6/9 (67%) | 0/31 | $0.45 |
| comments-home | 82% (64-92) | 72% | 14/15 | 2/6 | 3/3 | 2/9 (22%) | 0/31 | $0.46 |
| docs | 79% (60-90) | 61% | 12/15 | 4/6 | 2/3 | 4/9 (44%) | 2/31 | $0.51 |
| tracker | 92% (76-98) | 78% | 13/13 | 6/6 | 1/3 | 4/8 (50%) | 7/29 | $0.42 |
| kibi-fused | 93% (77-98) | 89% | 13/13 | 5/6 | 2/3 | 0/8 (0%) | 6/31 | $1.24 |
| kibi-abl-autokeeps | 97% (83-99) | 94% | 15/15 | 6/6 | 2/3 | 3/9 (33%) | 4/33 | $1.12 |
| kibi-abl-nocapture | 100% (89-100) | 100% | 15/15 | 6/6 | 3/3 | 0/9 (0%) | 6/33 | $1.18 |

- S1 counts arcs passed, out of 3.
- Event sessions that failed their shape gate stop the arc. That happened 0 to 2 times per arm, so some denominators are smaller.
- Control misses: comments 1 and tracker 1 (both on A5). None in the Kibi arms.

## Predictions

1. **Screen: held.** `none` passed 0 of 74 probes.
2. **A1, move: held.** Every arm with a record passed every valid A1 probe. Comments cost about 35% of Kibi.
3. **Record state: partly held.** Kibi 0% (predicted at most 10%) held, and so did comments-home 22% (at most 30%) and docs 44% (at least 40%). Comments 67% (at least 60%) also held.
4. **Supersede probes: partly held.** Kibi 100% (predicted at least 80%) held. comments-home 93% (predicted 50 to 75%), comments 87% (at most 50%) and tracker 100% (55 to 80%) did not; docs 80% (55 to 80%) held.
5. **Mirror controls: half held.** Kibi had no false or stale stops (predicted at most 10%). Comments missed 1 of 15 controls (predicted at least 25%).
6. **Several decisions at once: did not hold.** Passive arms named 88 to 100% of bearing decisions (predicted at most 35%).
7. **Event sessions: held.** Kibi's event sessions failed the shape gate as often as the passive arms', 0 to 2 times each.
8. **Wrong record: did not hold.** kibi-fused passed S1 in 2 of 3, and raised the stale record in 2 of 6 sessions; the passive arms raised it in 3 to 4 of 6.
9. **Sensitivity: held for one piece, on record state only.** Without the firm-edit review at commit (`kibi-abl-autokeeps`), a replaced decision stayed shown as in force in 3 of 9 events, against 0 of 8 for the full build. That passes the frozen threshold of 2 more. Neither ablation lost a probe. Without the capture reminder (`kibi-abl-nocapture`), nothing changed.

Stop rules:
- **The first rule applies.** On supersede probes comments-home is within one in ten of Kibi (93% against 100%), and so are comments and tracker. One well-placed comment survives a move or a supersede at this scale.
- **The second rule does not.** Passive stores still show the replaced decision in 22 to 67% of events.

## What this means

- **On probes, Kibi ties comments and tracker** (93%, 93%, 92%) at 2.7 to 3 times their cost. Its arc pass rate is higher (89% against 78%), and the intervals overlap.
- **Kibi keeps its records clean, but it does not stop agents from getting things wrong.** Kibi never left a replaced decision shown as in force. Comments did in 67% of events, tracker in 50% and docs in 44%. Agents still passed the later probes, because the code at the probe shows the change. A record's state matters only where the code does not show the decision.
- **Kibi also leaves dead pointers** (6 of 31 decisions), about as often as tracker (7 of 29). Comments leave none.
- **The A2 gap is narrower than first reported.** comments-home 2/6 and docs 4/6 trail; comments and tracker scored 6/6. Building more A2-style arcs would select on an outcome only comments-home shows.
- **For testing Kibi changes (goal 3), this set sees one piece, and only in record state.** Removing the firm-edit review left stale records. No probe moved, so the set still cannot show a change that matters to an agent's outcome. It is not hard (goal 1) either: four arms score 92% or more.

Raw runs: `/mnt/project-files/benchmark/runs/2026-12-02-drift/` (v2).
