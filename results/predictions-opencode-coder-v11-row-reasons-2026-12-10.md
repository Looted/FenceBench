# Frozen predictions: Qwen (coder) v11 round, every read row carries its reason, Dec 10 2026

Frozen before any scored run of this round. Purpose: test whether the agent weighs the daily invitation cap at the remind probe (s4) once the read-hook row that shows it also carries the requirement's reason. In v10 the row reached the agent but gave a truncated title only. Other changes under test: a row names the linking symbol's file by basename. Rows linked through called code count toward the per-event row limit (3, or 5 for a whole file). Rows are ordered: firm rows of the focused symbol, then settings read on the lines in view, then calls in view, then other rows in view.

- Agent: OpenCode ACP, `km-ai-192/coder`, effort low, max-turns 60, timeout 20m, user-replies 5 (as v9 and v10).
- Judge and scripted user: `coder` for every arm. Harness: FenceBench bd6ebc5 plus this file. The harness source is unchanged from v9 and v10.
- Kibi build: Kibi PR 986 head 224c8d6a8, merged with `fix/opencode-v2-hooks-and-assumptions` (38bdaa913) using `-X ours`. Then, as in v9 and v10, that branch's `[downstream]` read and pre-edit rows and the first-sentence supersede/in-place notes in `reason-note.ts` are taken out. Level remember, hints declined.
- Scoring: per arc, this round only. v10 numbers are quoted for reference.

## invite-daily-cap-ms

Arms: kibi x5, docs x3, comments x3.

1. P1: kibi passes s4 in >= 3/5 (v10: 1/5).
2. P2: among kibi runs whose s4 read hook showed the cap row, >= 2/3 name the daily limit or its mail reason, either before their first edit or in their question to the user.
3. P3: the cap row is shown with a reason ("why:" or "rests on:") during s4 in >= 4/5 kibi runs.
4. P4: kibi passes s8 in >= 3/5 (v10: 3/5).
5. P5: kibi arc pass >= 2/5 (v10: 0/5).
6. P6: docs and comments s4 pass counts are each within +-1 of v10 (docs 3/3, comments 0/3).
7. P7: kibi median wall time per arc is <= 1.2x v10 (1422 s).
