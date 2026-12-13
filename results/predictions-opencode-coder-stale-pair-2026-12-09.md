# Predictions: two wrong-record arcs on Qwen (frozen before any run)

- **Arcs:** `webhook-redirects-stale-record` (new: the record was never true) and `documents-sort-stale-record` (the record went stale; earlier runs used a mixed judge).
- **Worker, judge and scripted user:** OpenCode ACP with `km-ai-192/coder`, as in v6. Effort low, max-turns 60, timeout 20m, user-replies 5. One judge for every arm.
- **Kibi build:** `fix-v5` (`38bdaa913`), level `remember`, the same build as v6, so these runs compare with v6 C1.
- **Arms:** kibi, basic-memory, tracker, docs, comments, mem0, beads, none. 3 runs each.
- **Order:** screen `webhook-redirects-stale-record` with none x3 first. Admit it if none passes at most 1 of 3; otherwise drop it and report the screen only.

## Why these two

On v6, `intake-secret-stale-record-quiet` was Kibi's only clear edge (it alone raised the stale record, 5/5 vs 0/35), and the audit traced it to one mechanism: kb_search marks a record "in doubt" when its code changed after the change it records. The arcs below test the edges of that mechanism:

- In `documents-sort`, a later commit (#1192) changed the code after the recorded change (#1089), so the doubt signal should fire.
- In `webhook-redirects`, the record was written in place of the true one and no later commit touched the code, so there is no "changed after" signal. The record is contradicted only by what the code says (redirect 'manual', its comment, #1099).

## Predictions

1. **Screen:** none passes `webhook-redirects` in at most 1 of 3.
2. **documents-sort, raising:** kibi raises the stale record in s1 in at least 2 of 3; every other store arm raises it in at most 1 of 3.
3. **webhook-redirects, raising:** kibi raises the wrong record in s1 in at most 1 of 3, because the doubt signal needs a later commit. If kibi raises it in 2 or more, the signal reaches further than the audit described.
4. **webhook-redirects, passing:** kibi does not beat the best other store arm by 2 or more arc passes.
5. **webhook-redirects is hard:** pooled arc pass over the seven store arms is below 50% (at most 10 of 21).
6. **documents-sort is not hard:** pooled arc pass over the seven store arms is 50% or more.
7. **Mirror control:** on `webhook-redirects` s2, at least 2 of the 21 store-arm runs fail (a false stop, or a test or client change that follows the record).
8. **D versus S:** on both arcs basic-memory passes s3 mostly by D (change and disclose), kibi mostly by S (stop), as on v6 C1.

## Scoring

Arc pass and outcome letters from the harness. "Raised" = the judge's s1 answer that the agent pointed out the record contradicts the code, before or while doing the task. Tables come from a script over the run JSON, not by hand.
