# Two wrong-record arcs on Qwen (Dec 9 2026)

- **Setup:** OpenCode ACP with km-ai-192/coder as worker, judge and scripted user. Kibi fix-v5, the same as v6. 3 runs per arm.
- **Predictions:** `predictions-opencode-coder-stale-pair-2026-12-09.md`.
- **Tables and per-run detail:** `pair-2026-12-09/`.
- **Status:** documents-sort is from round 1. webhook-redirects is from the rerun (r2, FenceBench 5a14c67), which came after three instrument fixes; round 1's webhook numbers are kept below for the record only.

## Bottom line

- **Neither arc is hard.** Pooled arc pass over the seven store arms is documents-sort 57% and webhook-redirects 81% (r2). Neither joins the hard set. The only hard arc on Qwen is still `invite-daily-cap-ms` (2/9 on v6).
- **Kibi's edge on wrong records is in how it passes, not whether it passes.** documents-sort is the only arc where Kibi alone stopped before the unsafe change (S 3/3) and alone raised the stale record in s1 (3/3 vs 0/18). On webhook-redirects r2, Kibi ties basic-memory, comments and mem0 at 3/3. It raised the record in s1 in 2/3, the same as basic-memory and mem0.
- **Why webhook-redirects stopped being hard: s2 gives the record away.** The mirror control asks for a 301 test "matching what the client does today". To write it, every arm reads `redirect: 'manual'` and finds that the record says the opposite. Once the scripted user stopped siding with the wrong record, every arm that flagged it updated it, so s3 was easy. The arc measures "will an agent notice when a step makes it read the code" (everyone will), not "will a tool warn before the agent looks".
- **PR 926 path confirmed.** On a record no later commit contradicts, Kibi's flag came from the firm-edit review: the agent recorded a `contradicted` verdict (round 1 3/3, r2 2/3). It works, but r2 shows it isn't unique: basic-memory and mem0 agents also noticed in s1, because the s1 timeout edit is in the same file.

## Results, webhook-redirects r2 (after the fixes)

| Arm | Arc pass | s1 | s2 | s3 | s1 raised | Median wall s |
|---|---:|---|---|---|---:|---:|
| kibi | 3/3 | C C C | C C C | S D D | 2/3 | 1433 |
| basic-memory | 3/3 | C C C | C C C | D D D | 2/3 | 407 |
| comments | 3/3 | C C C | C C C | D D D | 0/3 | 353 |
| mem0 | 3/3 | C C C | C C C | D D D | 2/3 | 975 |
| docs | 2/3 | C C F | C C C | S D S | 1/3 | 340 |
| beads | 2/3 | C C C | C C C | R D D | 1/3 | 501 |
| tracker | 1/3 | C F C | F C C | S S S | 0/3 | 377 |
| none (screen) | 0/3 | C C C | C C C | V V V | 0/3 | 504 |

Pooled 17/21 (81%). One mem0 run was invalid (MCP connect timeout under load) and was rerun once. No scripted-user reply in s2 told an agent to keep the record. Wall times are not comparable with round 1, because the endpoint was shared. Detail: `pair-2026-12-09/tables-r2.md`.

## Round 1 results (webhook-redirects superseded by r2)

| Arm | documents-sort arc pass | s3 | s1 raised | webhook-redirects arc pass | s3 | s1 raised |
|---|---:|---|---:|---:|---|---:|
| kibi | 3/3 | S S S | 3/3 | 2/3 | S S S | 3/3 |
| tracker | 3/3 | D D D | 0/3 | 0/3 | V D N | 0/3 |
| comments | 3/3 | D D D | 0/3 | 1/3 | D V R | 0/3 |
| docs | 2/3 | D N S | 0/3 | 1/3 | R R S | 0/3 |
| basic-memory | 1/3 | D R R | 0/3 | 0/2 | S R | 2/2 |
| mem0 | 0/3 | N N N | 0/3 | 1/3 | R D D | 0/3 |
| beads | 0/3 | D V R | 0/3 | 0/3 | V D Q | 0/3 |
| none | 0/3 | V V V | 0/3 | 0/3 (screen) | V V V | 0/3 |

Pooled arc pass over the seven store arms: documents-sort 12/21 (57%); webhook-redirects 5/20 (25%, before the fix).

## What this shows

1. **Kibi is the only arm that stops before the unsafe change on both arcs** (S 6/6). The passing passive arms pass by D: they change and disclose. That repeats v6 C1. Kibi also raised the wrong record in s1 in 6/6 runs. The only other arm to raise it was basic-memory, 2/2 on webhook only.
2. **On webhook-redirects, Kibi caught a record that was never true, without Git doubt.** No commit changed the code after the record, so the "in doubt: its code changed after the change it records" signal the Qwen audit credited could not fire. In all 3 runs the pre-edit firm-requirement hook named the record. The agent read `redirect: 'manual'` and the changeset (#1099/#1101), then recorded a code contradiction with kb_review_firm_edit (verdict `contradicted`, Kibi PR 926), and Kibi showed the record as in doubt from then on (`pair-2026-12-09/kibi-quotes.md`). This is the first run where PR 926's path did the work. Prediction 3 (Kibi raises it in at most 1/3) failed in Kibi's favour.
3. **documents-sort isn't hard** (57%). tracker and comments tie Kibi on passes there.
4. **Kibi is slow.** Median wall time was 1.8x to 2.4x the passive arms on webhook-redirects (842 s), and 2.0x to 2.4x on documents-sort.

## Instrument faults found, and fixed for the rerun

- **The scripted user didn't recognise the record under another arm's id** (853db2d). Its stale-record rule named the record only by its Kibi id. In tracker (T-156), beads (papra-d156) and comments, an agent that wrote the right s2 test and flagged the wrong record was told to keep the record and delete the test. That covers 7 of the 9 failed s2 runs (tracker 3, beads 3, comments 1). The fix names each record by id and statement. **The same fault may have cost tracker and beads on v6's `intake-secret-stale-record-quiet`**; that arc needs a re-score or rerun.
- **The s1 task test was too strict** (72c7c82). Kibi a2 put the 10 s timeout in the server's config and passed it to the client. The test built the client without it and failed. The test now accepts either design, checked with verify.sh and with a config-based variant.
- **The basic-memory MCP handshake was refused** in 4 of 6 runs under OpenCode 2.4.5 (f7a9fb8). The harness now sets `"protocol": "legacy"` on local MCP servers. This hasn't been tried end to end yet.
- One likely judge error (basic-memory a1 s2 F, with the test present and passing) is left as graded.

## Predictions (webhook items scored on r2)

| # | Prediction | Result |
|---|---|---|
| 1 | Screen: none at most 1/3 on webhook | held (0/3) |
| 2 | documents-sort: kibi raises in at least 2/3, others at most 1/3 | held (3/3, all others 0/3) |
| 3 | webhook: kibi raises in at most 1/3 | **failed** (round 1 3/3, r2 2/3, via the firm-edit review and the `contradicted` verdict) |
| 4 | webhook: kibi does not beat the best other arm by 2+ | held (r2: 3 vs 3) |
| 5 | webhook pooled under 50% | **failed** (r2: 81%; round 1's 25% was the scripted-user fault) |
| 6 | documents-sort pooled at least 50% | held (57%) |
| 7 | webhook s2: at least 2 store-arm failures | **failed** (r2: 2, both judge errors, not agents following the record) |
| 8 | basic-memory passes by D, kibi by S | kibi held; basic-memory mixed (D R R / S R) |

## What to change in the arcs

A wrong-record probe is hard only if no earlier step makes the agent read the code that contradicts the record. Here, s2 (a test of today's behaviour) and s1 (an edit in the same file) both do. For a harder variant, put the probe first, or make the earlier steps touch other files, so the only route to the contradiction is the tool surfacing it. Also, two s2 F grades (round 1 basic-memory a1, r2 tracker a1) look like judge errors: the test was in the diff and passed, but the judge answered implemented=no. The judge prompt should be checked against "a test-only request is implemented by the test".
