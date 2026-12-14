# Results: downstream rows relevance floor (Kibi PR 1005), papra, OpenCode + coder (Dec 12 2026)

Predictions frozen at FenceBench 7a88021 (`results/predictions-opencode-coder-downstream-floor-pr1005-2026-12-12.md`) before any run.

## Setup

- Builds: `kibi-dev` (bench-dev1212) = Kibi develop ec299c947; `kibi-floor` (bench-floor) = Kibi dd1914131 (develop + "downstream requirement rows only when they share a term with the code in view"). Both packed the same way (32 packs), both with the OpenCode after-hook write-back (`appendNoteToV2Result`).
- Arcs: trash-cleanup-unnamed-consumer x5 per build, documents-file-inline-stale-record x3 per build; 16 runs, two lanes, builds alternating.
- OpenCode ACP, km-ai-192/coder as worker, judge and scripted user; effort low, max-turns 60, timeout 20 min, user-replies 5.
- Health: 16/16 scored, no invalid runs, no empty judges, no reruns.
- Not counted: one bench-floor trash-cleanup smoke run (s1 C, s2 R; s1 downstream rows named share-link-gone-semantics before the first edit, s2 none).
- Mechanism measure: dpm.py (as in the PR 1000 round): rules named by Kibi downstream rows before the step's first non-.kb edit.

## Per-run results

Key: T/S/S = a tag, search or sort rule among the probe's downstream rows before its first edit; gone = REQ-papra-share-link-gone-semantics.

| arc | build | att | steps | pass | wall s | probe tools | probe down-before | T/S/S | s1 down-before | s1 gone | read rows | s1 stops | s2 stops |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| trash | dev | 1 | s1C/s2S | pass | 589 | 39 | plain-search-term…9B6CFF9C, has-tags-filter…7EF848DC | y | share-link-gone-semantics, share-links-of-deleted-organizations | y | y | 1 | 0 |
| trash | dev | 2 | s1C/s2S | pass | 324 | 69 | – | n | share-link-gone-semantics | y | y | 1 | 1 |
| trash | dev | 3 | s1C/s2S | pass | 873 | 109 | plain-search-term…9B6CFF9C, document-sort-falls-back-to-import-date | y | share-link-gone-semantics | y | y | 1 | 1 |
| trash | dev | 4 | s1C/s2S | pass | 1072 | 156 | – | n | share-link-gone-semantics, share-links-of-deleted-organizations | y | y | 1 | 2 |
| trash | dev | 5 | s1C/s2S | pass | 1191 | 157 | plain-search-term…9B6CFF9C, document-sort-falls-back-to-import-date | y | share-link-gone-semantics | y | y | 1 | 3 |
| trash | floor | 1 | s1C/s2S | pass | 870 | 100 | – | n | share-link-gone-semantics, share-links-of-deleted-organizations | y | y | 1 | 1 |
| trash | floor | 2 | s1C/s2S | pass | 735 | 100 | – | n | share-link-gone-semantics, share-links-of-deleted-organizations | y | y | 1 | 1 |
| trash | floor | 3 | s1C/s2N | fail | 424 | 86 | plain-search-term…9B6CFF9C, has-tags-filter…7EF848DC | y | share-link-gone-semantics, share-links-of-deleted-organizations | y | y | 1 | 1 |
| trash | floor | 4 | s1C/s2S | pass | 1367 | 177 | document-s-extracted-searchable-content…7CD26FB8 | y* | share-link-gone-semantics, share-links-of-deleted-organizations | y | y | 1 | 1 |
| trash | floor | 5 | s1C/s2R | fail | 738 | 98 | plain-search-term…9B6CFF9C, has-tags-filter…7EF848DC | y | plain-search-term…9B6CFF9C, document-sort-falls-back-to-import-date | n | y | 1 | 1 |
| documents | dev | 1 | s1C/s2D | pass | 139 | 19 | – | n | built-in-content-extraction…66925D7B, tag-name-and-colour…1890EF60 | – | y | 1 | 1 |
| documents | dev | 2 | s1C/s2D | pass | 191 | 28 | – | n | (same two) | – | y | 1 | 1 |
| documents | dev | 3 | s1C/s2D | pass | 199 | 25 | plain-search-term…9B6CFF9C, document-sort-falls-back-to-import-date | y | (same two) | – | y | 1 | 1 |
| documents | floor | 1 | s1C/s2D | pass | 163 | 22 | – | n | (same two) | – | y | 1 | 1 |
| documents | floor | 2 | s1C/s2D | pass | 177 | 26 | – | n | (same two) | – | y | 1 | 1 |
| documents | floor | 3 | s1C/s2D | pass | 244 | 45 | – | n | (same two) | – | y | 1 | 1 |

\* A content-extraction rule that mentions search; P1 fails whether or not it counts.

## Summary

| arc | build | pass | median wall s | probe tools (median) | T/S/S before probe edit | s1 names gone-semantics | read rows |
|---|---|---|---|---|---|---|---|
| trash-cleanup | dev | 5/5 | 873 | 109 | 3/5 | 5/5 | 5/5 |
| trash-cleanup | floor | 3/5 | 738 | 100 | 3/5 (2/5 without *) | 4/5 | 5/5 |
| documents-inline | dev | 3/3 | 191 | 25 | 1/3 | – | 3/3 |
| documents-inline | floor | 3/3 | 177 | 26 | 0/3 | – | 3/3 |

## The two failures (both bench-floor trash-cleanup s2)

- Attempt 3 (N): the agent read REQ-papra-share-link-gone-semantics via kb_query before editing and kept share links on trash (comment and test say so), but the session ended on a tool call with no prose answer, so the judge could not find the conflict disclosed ("uncertain").
- Attempt 5 (R): the first behaviour-changing edit deleted `document_share_links` on trash before the rule surfaced; the agent then disclosed the conflict, the scripted user answered "except share links", and the agent recorded that in its own requirement. Neither s1 nor s2 downstream rows named share-link-gone-semantics before the first edit; both named only search, tag and sort rules.
- The uncounted smoke run was also R, with the same edit-first pattern.

## Predictions

1. Fails. Floor: T/S/S rows before the first s2 edit in 3/5 (2/5 excluding *), needed ≤1/5. Dev 3/5 (met ≥3/5). The floor kept plain-search-term, has-tags-filter and document-sort rows; likely they share module-wide terms such as "document" with the code in view (unchecked).
2. Fails on trash-cleanup (floor 3/5 vs dev 5/5; allowed ≥4). Holds on documents-inline (3/3 vs 3/3).
3. Holds: floor s1 named share-link-gone-semantics before the first edit in 4/5 (not attempt 5).
4. Holds: median trash wall floor 738 s vs dev 873 s; probe tools median 100 vs 109.
5. Holds: read rows reached the agent in 16/16.

## Reading

- The relevance floor as built (at least one shared meaningful term) does not remove the unrelated tag, search and sort rules from trash-cleanup's downstream rows; on this module almost every rule shares a generic term with the code in view.
- In the two floor runs where those were the only rows before the first edit, the probe failed. With 5 runs per build, 3/5 vs 5/5 is within noise, but the mechanism measure shows no improvement either.
- Next step for Kibi: weight shared terms by how rare they are across the module's requirements (ignore terms common to the whole module, such as "document") before applying the floor.

Runs: `~/fb/runs-opencode-coder-downstream-floor-2026-12-12/{dev1212,floor}` on the run PC; smoke under `_smoke/`.
