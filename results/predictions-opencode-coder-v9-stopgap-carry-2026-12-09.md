# Frozen predictions: Qwen (coder) v9 round, stopgap carried on supersede, Dec 9 2026

Frozen before any scored run of this round. Purpose: test four Kibi changes made after v8. A superseding requirement inherits the old reason's stopgap sentences into `rests_on`. A superseding write that drops an inherited item without cited words is refused. Write notes also appear in `nextActions`. The read hook shows a requirement implemented by the code in view even when the session's character budget is spent.

- Agent: OpenCode ACP, `km-ai-192/coder`, effort low, max-turns 60, timeout 20m, user-replies 5 (as v7/v8).
- Judge and scripted user: `coder` for every arm. Harness: FenceBench 2f6da3f plus this file, so v9 replies stay comparable to v8.
- Kibi build: Kibi PR 957 head 788726d1c merged with `fix/opencode-v2-hooks-and-assumptions` (38bdaa913) using `-X ours`, then with that branch's `[downstream]` read rows (e4886f0b7) and its first-sentence supersede/in-place notes in `reason-note.ts` taken out. Level remember, hints declined.
- Scoring: per arc, this round only. v8 numbers are quoted for reference.

## invite-daily-cap-ms

Arms: kibi x5, docs x3, comments x3.

1. At s8, the current invite-cap requirement in the kibi KB holds the stopgap (mentions organizations) in `rests_on` in >= 4/5 runs (v8: 1/5).
2. kibi passes s8 in >= 3/5 (v8: 1/5).
3. In every kibi run where s8 reads `organizations.config.ts`, the read hook shows the current invite-cap requirement.
4. At least one kibi run hits the drop refusal (`rests_on_drop_uncited`) or is accepted on cited words. If none does, say so, because then the refusal went untested.
5. kibi arc pass >= docs arc pass (v8: 1/5 vs 1/3).
6. kibi median wall time per arc is within 1.2x of v8 (1292 s).
