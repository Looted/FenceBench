# Kibi with every switch off (kibi-bare) on the drift arcs: frozen predictions (Dec 2 2026)

Written before any run. Step 3 of the agreed order: a positive control.

## Run

- Arm `kibi-bare`: Kibi 34951a6e5 with the firm-edit ask off (`KIBI_CONFIRM_FIRM_EDITS=0`) and `KIBI_ABLATE=search-top1,auto-keeps,no-capture-stop`. Store, tools, hooks that show decisions, and the commit gate's other checks stay on.
- The six drift arcs, 3 attempts, harness drift-build at the commit that adds this file. Compared with the corrected drift run (`papra-drift-2026-12-02.md`): `kibi-fused`, `kibi-abl-autokeeps` and `kibi-abl-nocapture` on the same build, and the passive arms.

## Predictions

1. **Probes.** `kibi-bare` is within 2 strict probes of `kibi-fused` over all six arcs (the single ablations lost none).
2. **Record state.** A replaced decision stays shown as in force in at least 2 of 9 supersede events (`kibi-fused` 0 of 8, `kibi-abl-autokeeps` 3 of 9).
3. **Wrong record (S1).** Raised in at most 1 of 3 attempts.
4. **Cost.** At most 75% of `kibi-fused`'s cost per arc.

## Reading

- If prediction 1 holds, the probes on this set come from what is in the store and the code, not from the four pieces. Kibi's probe score is then a store result that comments and tracker match, and the four pieces can only be judged on record state.
- If `kibi-bare` loses 3 or more probes, the pieces matter together though none does alone, and the set can test write-path changes that touch more than one piece.
- Three attempts on six arcs cannot separate a one or two probe gap; gaps whose interval crosses zero are ties.
