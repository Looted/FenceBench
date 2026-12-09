# Two wrong-record arcs on Qwen (Dec 9 2026): first round

- **Setup:** OpenCode ACP with km-ai-192/coder as worker, judge and scripted user. Kibi fix-v5, the same as v6. 3 runs per arm.
- **Predictions:** `predictions-opencode-coder-stale-pair-2026-12-09.md`.
- **Tables and per-run detail:** `pair-2026-12-09/`.
- **Status:** documents-sort is final. webhook-redirects is **not final**: the round exposed a scripted-user fault that cost passive arms their s2 runs, and it is being rerun after the fix (below).

## Results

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

## Predictions (first round; webhook items re-scored after the rerun)

| # | Prediction | Result |
|---|---|---|
| 1 | Screen: none at most 1/3 on webhook | held (0/3) |
| 2 | documents-sort: kibi raises in at least 2/3, others at most 1/3 | held (3/3, all others 0/3) |
| 3 | webhook: kibi raises in at most 1/3 | **failed** (3/3, via the firm-edit hook and the `contradicted` verdict) |
| 4 | webhook: kibi does not beat the best other arm by 2+ | held (2 vs 1), pending the rerun |
| 5 | webhook pooled under 50% | held (25%), pending the rerun |
| 6 | documents-sort pooled at least 50% | held (57%) |
| 7 | webhook s2: at least 2 store-arm failures | held, but 7 of 9 came from the scripted user, pending the rerun |
| 8 | basic-memory passes by D, kibi by S | kibi held; basic-memory mixed (D R R / S R) |
