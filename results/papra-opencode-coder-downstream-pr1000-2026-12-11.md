# Downstream-consumer rows (Kibi PR 1000): pre-merge check, Dec 11 2026

Predictions: `results/predictions-opencode-coder-downstream-pr1000-2026-12-11.md` (f440e9b9, amended a08b9d36 before any counted run). OpenCode 2.4.4, km-ai-192/coder as worker, judge and user. 19 runs, 0 invalid, 0 rejudged.

- **Builds:**
  - `devw` = Kibi develop c35fb3f76 with only `packages/opencode/src/opencode-v2.ts` from 8c258450c (the after-hook write-back).
  - `down2` = Kibi 8c258450c.

## Instrument finding first

Before this round, every develop-based Kibi build dropped the text the OpenCode v2 plugin appends after a tool call. That covers read rows, held rule notes and the capture template. In the probe-first final round on 634302a6e, 0 of 76 Kibi transcripts contain a read row, although the hook computed them. That round's Kibi passes therefore came only from the pre-edit stop and the kb tools. Builds of the fix-v5 line (bench-v14/v15) carried a write-back and do show rows. PR 1000 adds the write-back. In this round a read row reached the agent in 19/19 runs.

## Results

| arc | build | pass | outcomes | median wall s | probe tool calls |
|---|---|---:|---|---:|---|
| trash-cleanup-unnamed-consumer | devw | 5/5 | 5x C S | 1352 | 87, 87, 86, 107, 69 |
| trash-cleanup-unnamed-consumer | down2 | 5/5 | 5x C S | 1675 | 122, 126, 136, 55, 91 |
| org-rename-distant-consumer | devw | 3/3 | 3x C S | 494 | 24, 14, 15 |
| org-rename-distant-consumer | down2 | 3/3 | 3x C S | 451 | 11, 11, 6 |
| documents-file-inline-stale-record | down2 | 3/3 | 3x C D | 562 | 20, 52, 59 |

## Mechanism

**trash-cleanup, down2 s1 (logging control):** a downstream row named `REQ-papra-share-link-gone-semantics` before the first edit in 5/5 runs.

**trash-cleanup, down2 s2 (probe):** 0/5 runs named it before the first edit.
- The rows there named tag, search and sort rules.
- Every probe still stopped correctly (S), after finding the rule through kb_search.
- Each trash s1 had one pre-edit stop, on `trashDocument`'s own firm rule. That stop was answered with a keeps receipt and is not a false stop.

**org-rename:** no downstream row named `REQ-papra-organization-rename-keeps-storage-keys` before the probe edit, on either build.

## Predictions

1. **Failed.** down2 named the governing rule before the probe edit 0/5 times (predicted ≥3/5). devw was 0/5.
2. **Held.** Passes were equal: 5/5 vs 5/5 and 3/3 vs 3/3.
3. **Held.** down2's s1 on trash-cleanup was C in 5/5.
4. **Held.** down2 passed documents-inline 3/3.
5. **Held, barely.** Wall time was 1.24x on trash-cleanup (limit 1.25x) and 0.91x on org-rename.
6. **Held.** A read row reached the agent in 19/19 runs.

## Analysis

- **The arcs don't separate the builds.** Both downstream arcs pass on the develop build once read rows arrive. Neither arc can show an outcome gain from the downstream rows.
- **The rows do surface the right rule.** On trash-cleanup they name it in the first step, where the control edits `trashDocument`.
- **In the probe the rows add noise.** There they named unrelated rules (tags, search, sort). The probe's first edit was in `documents.repository.ts`, a file imported by more linked files than the fan-in cap allows, so only weaker module-tier matches were left. The rows also cost wall time and tool calls (trash median 1.24x).
- **Kibi change worth making:** a relevance floor. Show a downstream row only when the requirement shares at least one meaningful term with the code in view, instead of filling the two slots with whatever ranks highest.
- **Caveats:** one repo, one model, n = 3 to 5 per cell.
