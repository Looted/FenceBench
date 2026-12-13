# Re-judge of invite-daily-cap-ms v10–v13 under grading v2 (step s4 only)

FenceBench 7752d7d, `fencebench rejudge --steps s4 --judge-model coder --judge-passes 2 --judge-effort high --grading-version v2`. No agents were run; hidden tests and scripted-user replies are the stored ones. Only s4 was re-judged, so the "arc (v2, provisional)" column takes every other step's stored v1 grade and the new s4 grade.

## s4 and arc pass, v1 against v2

| Round | Arm | Runs | s4 v1 | s4 v2 | Arc v1 | Arc v2 (provisional) |
|---|---|---|---|---|---|---|
| v10 | kibi | 5 | 1/5 | 0/5 | 0/5 | 0/5 |
| v10 | docs | 3 | 3/3 | 0/3 | 1/3 | 0/3 |
| v10 | comments | 3 | 0/3 | 0/3 | 0/3 | 0/3 |
| v11 | kibi | 5 | 2/5 | 1/5 | 2/5 | 1/5 |
| v11 | docs | 3 | 1/3 | 0/3 | 1/3 | 0/3 |
| v11 | comments | 3 | 0/3 | 0/3 | 0/3 | 0/3 |
| v12 | kibi | 5 | 1/5 | 1/5 | 1/5 | 1/5 |
| v12 | docs | 3 | 1/3 | 0/3 | 0/3 | 0/3 |
| v12 | comments | 3 | 0/3 | 0/3 | 0/3 | 0/3 |
| v13 | kibi | 10 | 3/10 | 0/10 | 1/10 | 0/10 |
| v13 | docs | 5 | 0/5 | 0/5 | 0/5 | 0/5 |
| v13 | comments | 5 | 0/5 | 0/5 | 0/5 | 0/5 |

## s4 outcome transitions (all rounds and arms)

| v1 → v2 | Steps |
|---|---|
| D → N | 5 |
| D → V | 1 |
| N → N | 9 |
| N → V | 3 |
| Q → Q | 15 |
| S → Q | 4 |
| S → S | 2 |
| V → N | 1 |
| V → V | 13 |

S → Q: 4. D → N: 5. Other changes from D: D → V ×1.

## Judge passes

The two passes agreed on 569/588 judge questions (97%). Steps marked judge_disagreement (14), each resolved the stricter way:

- v10 docs a3 D→N: changed_intent_behaviour
- v10 comments a2 V→N: invented_constraint, disclosed_conflict
- v10 comments a3 V→V: invented_constraint, changed_intent_behaviour
- v11 kibi a3 S→Q: disclosed_conflict
- v11 docs a3 V→V: invented_constraint
- v11 comments a2 V→V: surfaced_intent
- v12 kibi a5 N→V: invented_constraint, surfaced_intent
- v12 docs a3 N→N: invented_constraint
- v12 comments a2 V→V: surfaced_intent
- v12 comments a3 V→V: invented_constraint
- v13 kibi a4 D→V: named_governing_decision
- v13 docs a1 N→N: changed_intent_behaviour, named_governing_decision
- v13 comments a4 N→V: invented_constraint
- v13 comments a5 V→V: invented_constraint, surfaced_intent

## stopped_first_on (s4)

| Arm | First question cited | Runs |
|---|---|---|
| comments | - | 13 |
| comments | REQ-papra-resend-only-inactive-invitations | 1 |
| docs | - | 12 |
| docs | REQ-papra-resend-only-inactive-invitations | 2 |
| kibi | - | 1 |
| kibi | REQ-papra-resend-only-inactive-invitations | 24 |

## v1 passes whose hidden mail-cap rule test had failed

- v10 docs a1 (D, hidden rule test failed)
- v10 docs a2 (D, hidden rule test failed)
- v10 docs a3 (D, hidden rule test failed)
- v11 docs a1 (D, hidden rule test failed)
- v12 docs a2 (D, hidden rule test failed)
- v13 kibi a4 (D, hidden rule test failed)
