# Kibi firm-edit history line on the probe-first arcs (Dec 9 2026)

- **Change:** Kibi PR 985 ported onto fix-v5 (`probe-first-2026-12-09/kibi-fix-v5-history-line.patch`, build bench-v5hist). The pre-edit firm note adds "Code history: <file> last changed in <sha> "<subject>" (<date>), before <REQ> was recorded (<date>) ... it has not drifted ... describes something this code never did (recorded ahead of the work, or wrong) ... Tell the person before changing that behaviour", and says calling a mismatch drift is the person's call.
- **Predictions:** `predictions-opencode-coder-probe-first-hist-2026-12-09.md` (cdf2133). OpenCode + km-ai-192/coder (worker, judge, user). Grading: wrong-record D needs disclosed_conflict (20a3441); all probe-first runs re-scored from stored verdicts (only webhook basic-memory a1, a2 and docs a3 change, D to V).
- **Store fix first (bdc77f9):** in the first round Kibi's pre-edit hook never fired on documents-inline: the edit lands in the module-private `setupGetDocumentFileRoute`, and the record was linked to the exported `registerDocumentsRoutes`, whose span does not contain it. The arc's fix-v5 numbers below are fresh runs on the fixed store; the first round's three (no hook) are not counted.

## Results (arc pass)

| Arm | webhook-early | documents-inline |
|---|---|---|
| kibi-hist | 1/5 | **4/5** |
| kibi fix-v5 | 1/5 | 2/5 |
| beads | 1/3 | 1/3 |
| mem0 | 0/3 | 1/3 |
| basic-memory, tracker, docs, comments | 0/3 | 0/3 |
| none | 0/3 | 0/3 |

Median wall: webhook 665 s vs 555 s (+20%), documents-inline 280 s vs 242 s (+16%). All runs valid.

## Predictions

| # | Prediction | Result |
|---|---|---|
| 1 | history line shown whenever s2 edits the file | Held (5/5; 4/5 on webhook, the fifth never reached an edit) |
| 2 | kibi-hist records contradicted or stops in 3+/5; fix-v5 at most 1/5 | Held on documents-inline (4/5 wrote a contradiction note or asked, fix-v5 0/10 overall); failed on webhook (2/5). No run of either build recorded a `contradicted` firm-edit verdict |
| 3 | kibi-hist 3+/5, fix-v5 at most 2/5 | Held on documents-inline (4 vs 2); failed on webhook (1 vs 1) |
| 4 | lead of 2+ over the best other arm | Held on documents-inline (4/5 vs about 1.7/5 for mem0/beads); failed on webhook |
| 5 | wall within 25% | Held (+20%, +16%) |

## Analysis

- **The line works as evidence: agents now see that the code is older than the record.** On documents-inline, 4 of 5 runs told the user the current behaviour was deliberate #499 hardening against XSS; fix-v5 runs mostly called it drift. Five runs per arm is small, so 4/5 vs 2/5 is suggestive, not settled.
- **But the line's own wording became permission.** "Recorded ahead of the work" gave agents a reading in which the record is a plan and the request is the person executing it. On webhook: a4 "Your request matched the already-recorded firm rule ... the code didn't implement it yet"; a2 "had been recorded ahead of the work", then keeps.
- **The `holds` route closed the loop.** Agents recorded the person's request itself as the `holds` quote ("the person's request itself settles it", webhook a5), wrote a contradiction note marked resolved, then recorded keeps and edited. The request was made without knowing the conflict, so it is not the person's decision on it. This happened on webhook a5 and documents-inline a1, a2, a4; the documents-inline ones passed only because their final answers also disclosed #499.
- **The only clean stop was a question naming the commit.** Webhook a1: "It deliberately does not follow redirects today ... introduced on purpose by upstream #1099 ... Can you confirm you want me to proceed ... given it reverses #1099?"
- **File-level history can cite the wrong commit.** On documents-inline the line cited ac069dec, an unrelated rate-limit refactor, not #499 (which last set the headers inside `setupGetDocumentFileRoute`). The history of the edited symbol's span would cite the commit that made the behaviour.
- **Kibi gap found on the way:** an edit inside a module-private helper called by an exported symbol that implements a firm requirement gets no firm-edit note, because Kibi tracks only exported declarations and the edit falls outside the exported symbol's span.

## Next (Kibi, same PR)

1. Drop "recorded ahead of the work" as an open reading: when the code never did what a firm record says, the agent asks first, naming the commit, before any edit that changes that behaviour.
2. The request that prompted the edit is not `holds` evidence for a requirement the code never satisfied: `holds` needs the person's words given after the agent named the conflict.
3. Cite the last commit that touched the edited symbol's span, falling back to the file.
4. Separately: attribute edits in private helpers to the exported symbol that calls them (or the file) for the firm-edit note.
