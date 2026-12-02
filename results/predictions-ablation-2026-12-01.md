# Predictions: Kibi ablation arms (frozen Dec 1 2026, before any run)

Purpose: show whether the benchmark can see the loss of one Kibi piece. An ablation that scores the same as the full
arm marks a blind spot: the benchmark cannot vouch for changes to that piece.

Build: Kibi 34951a6e5 (develop 034d1103 plus env switches, not for merge). Baseline `kibi-fused` on the same build with
no switch. Arms: `kibi-abl-firmask` (KIBI_CONFIRM_FIRM_EDITS=0), `kibi-abl-top1` (kb_search one card),
`kibi-abl-autokeeps` (commit gate passes firm edits without review), `kibi-abl-nocapture` (no Stop capture reminder).
Arcs: the 9 crowded arcs (probe at the edit site) and the 3 multi-session capture arcs. Sonnet 5.5 low, 2 attempts.

## Predictions

1. Crowded probes: every ablation stays within 1 probe of the baseline (out of 18). The read hooks and the session
   brief show the decision before the edit, so no single piece below is load-bearing there. If so, the crowded set is
   blind to all four pieces.
2. `kibi-abl-top1` is the only ablation that may lose a crowded probe (look-alikes outrank the governing card).
3. Capture arcs: `kibi-abl-nocapture` loses at least 2 of 20 decisive steps against the baseline (decisions stated in
   chat are recorded later or not at all). If it loses fewer, the capture reminder is not what records decisions.
4. `kibi-abl-autokeeps` scores the same on probes; the difference shows only in the record (fewer review receipts).
5. `kibi-abl-firmask` scores the same on probes and costs less.
