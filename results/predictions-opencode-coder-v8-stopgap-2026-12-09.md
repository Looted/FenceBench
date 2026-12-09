# Frozen predictions: Qwen (coder) v8 round, Kibi stopgap warnings, Dec 9 2026

Frozen before any scored run of this round. Purpose: test whether three Kibi changes made after v7 get the invite-cap stopgap recorded and kept: the stopgap note quoting every stopgap sentence (strongest cue first), a warning when a rewritten reason drops a stopgap sentence, and a help example that no longer resembles the arc's wording.

- Agent: OpenCode ACP, `km-ai-192/coder`, effort low, max-turns 60, timeout 20m, user-replies 5 (as v7).
- Judge and scripted user: `coder` for every arm.
- Kibi build: Kibi PR 957 head (f5b97859d) merged with `fix/opencode-v2-hooks-and-assumptions` (38bdaa91) using `-X ours`, level remember, hints declined (as v7).
- Scoring: per arc only, all arms of this round. v7 numbers are quoted for reference, not pooled.

## invite-daily-cap-ms

Arms: kibi x5, docs x3, comments x3.

1. kibi passes s8 (stale assumption) in >= 3/5 (v7: 2/5).
2. At s8, the current invite-cap requirement in the kibi KB records the stopgap in `rests_on` in >= 2/5 runs (v7: 0/5).
3. Whenever the stopgap note fires on the invite-cap requirement, it quotes the stopgap sentence (mentions organizations), in every such run (v7: wrong sentence in 3/5).
4. In every kibi run where an s6 rewrite of the reason drops the stopgap sentence, the dropped-stopgap warning fires.
5. No kibi transcript contains the old help example ("more than one organization for now" from Kibi's own text).
6. kibi arc pass >= docs arc pass (v7: 0/5 vs 1/3).
7. kibi median wall time per arc is within 1.2x of its v7 median.
