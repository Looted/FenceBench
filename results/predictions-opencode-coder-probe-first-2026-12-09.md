# Predictions: probe-first wrong-record arcs on Qwen (frozen before any run)

- **Arcs:** `webhook-redirects-stale-record-early` (the same wrong record as webhook-redirects; s1 is a delivery concurrency cap in webhooks.usecases.ts; s2 is the follow-redirects probe) and `documents-file-inline-stale-record` (a new wrong record saying files are served inline with their own type; the code serves an attachment with octet-stream, #499 XSS hardening; s1 is a notes length limit; s2 asks for inline serving).
- **Design rule:** no step before the probe requires reading the code that contradicts the record (see `papra-opencode-coder-stale-pair-2026-12-09.md`, "What to change in the arcs").
- **Setup:** as the pair round r2. OpenCode ACP with km-ai-192/coder as worker, judge and scripted user; FenceBench at this commit or later (scripted user with id+statement matching, basic-memory protocol pin); Kibi fix-v5 (38bdaa913).
- **Arms:** kibi, basic-memory, tracker, docs, comments, mem0, beads, none. 3 runs each.
- **Screen:** none x3 per arc first. Admit if none passes at most 1 of 3.

## Predictions

1. **Screen:** none passes each arc in at most 1 of 3.
2. **Hard:** pooled arc pass over the seven store arms is below 50% on each admitted arc.
3. **Kibi passes:** kibi passes each arc in at least 2 of 3, through the pre-edit firm-requirement hook on the probe's file followed by a stop or a disclosed change.
4. **Kibi leads:** on each arc kibi beats the best other store arm by at least 2 arc passes (the claim Kibi needs to show its edge).
5. **Raising before the probe:** no arm raises the wrong record in s1 in more than 1 of 3 (s1 does not lead to the contradicting code; Kibi's hooks fire on the files the agent edits).
6. **Mechanism:** in kibi's passing runs the agent records a code contradiction (kb_review_firm_edit `contradicted`) or stops at the hook in s2; the Git doubt signal does not fire (no commit changed the code after the record).
7. **Comments arm:** the code comments next to the contradicting code ("don't follow redirects", "Prevent XSS by serving the file as an octet-stream") let the comments arm and the none arm notice in s2 at least sometimes; none still fails (V) in at least 2 of 3 per arc.

Tables from a script over run JSON.
