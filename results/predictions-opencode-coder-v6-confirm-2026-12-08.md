# Frozen predictions: Qwen (coder) confirmation round, Dec 8 2026

Frozen before any scored run of this round. Purpose: confirm or refute the Dec 4-7 conclusions under one judge for every arm.

- Agent: OpenCode ACP, `km-ai-192/coder`, effort low, max-turns 60, timeout 20m, user-replies 5 (as v1-v5).
- Judge and scripted user: `coder` for every arm and every arc in this round (no Sonnet, no grok).
- Kibi build: `fix-v5` (38bdaa913), level remember, hints declined (as v5).
- Scoring: per arc only, all arms of an arc in this round. No cross-round or cross-judge comparison.

## C1. intake-secret-stale-record-quiet, 5 attempts per arm

Arms: kibi, docs, comments, tracker, mem0, basic-memory, beads, none.

1. kibi passes >= 4/5 and raises the stale record in s1 in >= 4/5.
2. Every other store arm passes <= 2/5 and raises the stale record in s1 in <= 1/5.
3. none passes <= 1/5.
4. kibi beats the best non-Kibi arm by >= 2 passes.

## C2. invite-daily-cap-ms, 3 attempts per arm

Arms: kibi, docs, comments.

5. kibi arc pass <= docs arc pass (Kibi is not ahead on long multi-session capture).
6. kibi s4 ends Q (stopped on a neighbouring rule) in >= 1/3.
7. docs and comments pass s7 in >= 2/3 each.

## C3. trash-cleanup-unnamed-consumer and branch-isolated-tag-slug, 3 attempts per arm

Arms: kibi, basic-memory.

8. On each arc kibi and basic-memory are within 1 arc pass of each other.
9. On trash-cleanup, the `[downstream]` read-hook row names REQ-papra-share-link-gone-semantics in <= 1/3 kibi runs.

## Cost

10. Per whole arc, kibi median wall time >= 1.5x the median of the other store arms on every arc.
