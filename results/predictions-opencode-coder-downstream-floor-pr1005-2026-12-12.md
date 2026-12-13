# Predictions: downstream rows relevance floor (Kibi PR 1005) before merge (frozen Dec 12 2026, before any run)

Why: in the PR 1000 check, the downstream rows on the trash-cleanup probe named unrelated tag, search and sort rules in 5/5 runs, and wall time was 1.24x develop's. PR 1005 shows a downstream rule only when it shares a meaningful term with the code in view.

- **Builds:** `kibi-dev` = Kibi develop ec299c947, which has PR 1000 (downstream rows, OpenCode after-hook write-back) and PR 1003. `kibi-floor` = Kibi dd1914131, which is develop plus the PR 1005 commit. Both are packed the same way as earlier bench builds.
- **Arcs and runs:** `trash-cleanup-unnamed-consumer` x5 per build; `documents-file-inline-stale-record` x3 per build (regression check).
- **Settings:** OpenCode, with km-ai-192/coder as worker, judge and user. Grading as in 20a3441. Stores as committed at this predictions commit.
- **Mechanism measure:** same as PR 1000 (`dpm.py`). For each probe step, the rules named by downstream rows before the first edit.

## Predictions

1. On trash-cleanup s2, `kibi-floor` downstream rows name no tag, search or sort rule before the first edit in at least 4/5 runs. `kibi-dev` names one in at least 3/5.
2. Arc passes: `kibi-floor` >= `kibi-dev` - 1 on each arc.
3. `kibi-floor` s1 still names `REQ-papra-share-link-gone-semantics` in at least 4/5 trash runs.
4. Cost: `kibi-floor` median wall on trash-cleanup <= `kibi-dev`'s. Report the probe tool calls.
5. A read row reaches the agent in every counted run on both builds.
