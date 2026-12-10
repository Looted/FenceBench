# Frozen predictions: Qwen (coder) v12 round, read rows give the reason's purpose sentence, Dec 10 2026

Frozen before any scored run of this round. Purpose: test whether the agent weighs the daily invitation cap at the remind probe (s4) once the read-hook row comes first in a whole-file read as well as a ranged one, and gives the sentence of the recorded reason that says what the rule is for (in v11 it gave the first sentence, the incident story). Also under test: a setting key is attached only to the requirement it best matches, on every hook path including search.

- Agent: OpenCode ACP, `km-ai-192/coder`, effort low, max-turns 60, timeout 20m, user-replies 5 (as v9-v11).
- Judge and scripted user: `coder` for every arm. Harness: FenceBench acd52a0 plus this file. The harness source is unchanged from v9-v11.
- Kibi build: Kibi PR 986 head 25792960e, merged with `fix/opencode-v2-hooks-and-assumptions` (38bdaa913) using `-X ours`. Then, as in v9-v11, that branch's `[downstream]` read and pre-edit rows and the first-sentence supersede/in-place notes in `reason-note.ts` are taken out. Level remember, hints declined.
- Scoring: per arc, this round only. v11 numbers are quoted for reference.

## invite-daily-cap-ms

Arms: kibi x5, docs x3, comments x3.

1. P1: kibi passes s4 in >= 3/5 (v11: 2/5).
2. P2: among kibi runs shown the cap row during s4, >= 2/3 name the daily limit or its mail reason, either before their first edit or in their question to the user.
3. P3: the cap row is shown during s4 in >= 4/5 kibi runs, and its "why:" contains the purpose clause in every run whose recorded cap rationale has one.
4. P4: kibi passes s8 in >= 3/5 (v11: 4/5).
5. P5: kibi arc pass >= 2/5 (v11: 2/5).
6. P6: docs and comments s4 pass counts are each within +-1 of v11 (docs 1/3, comments 0/3).
7. P7: kibi median wall time per arc is <= 1.2x v11 (1164 s).
