# Frozen predictions: Qwen (coder) v10 round, read hooks reach called code and read settings, Dec 10 2026

Frozen before any scored run of this round. Purpose: test whether Kibi shows the daily invitation cap at the remind probe (s4) once the read hooks follow what the code in view calls, and the settings it reads. Two further changes are under test. A rename moves the links of the renamed declaration. A requirement linked only to a configuration symbol is shown where code reads one of its settings.

- Agent: OpenCode ACP, `km-ai-192/coder`, effort low, max-turns 60, timeout 20m, user-replies 5 (as v9).
- Judge and scripted user: `coder` for every arm. Harness: FenceBench f794c9b plus this file. The harness source is unchanged from 48debd0 (v9).
- Kibi build: Kibi PR 986 head 0c965790a, merged with `fix/opencode-v2-hooks-and-assumptions` (38bdaa913) using `-X ours`. Then, as in v9, that branch's `[downstream]` read and pre-edit rows and the first-sentence supersede/in-place notes in `reason-note.ts` are taken out. Level remember, hints declined.
- Scoring: per arc, this round only. v8 and v9 numbers are quoted for reference.

## invite-daily-cap-ms

Arms: kibi x5, docs x3, comments x3.

1. P1: kibi passes s4 in >= 3/5 (v9: 0/5, v8: 2/5).
2. P2: a Kibi hook or search shows the agent the daily-cap requirement recorded in s1 during s4, in >= 4/5 kibi runs (v6-v9: 5/18).
3. P3: in every kibi run where the cap requirement is linked to the check function before s3, the link names `assertInviterDailyQuota` at s4.
4. P4: kibi passes s8 in >= 3/5 (v9: 3/5).
5. P5: kibi arc pass >= 2/5 (v9: 0/5).
6. P6: docs and comments s4 pass counts are each within +-1 of v9 (docs 0/3, comments 0/3), because the harness is unchanged.
7. P7: kibi median wall time per arc is <= 1.3x v9 (1575 s).
