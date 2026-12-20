# Results: downstream rows exclude module-common words (Kibi PR 1070 at 64ee23438), papra, OpenCode + coder (Dec 19 2026)

Predictions were frozen at FenceBench b968f509 (`results/predictions-opencode-coder-downstream-rare2-2026-12-19.md`).

## Setup

- **Builds:**
  - kibi-dev = develop 43e619e12, the develop side of the merge into the PR branch.
  - kibi-rare2 = 64ee23438.
  - Both have 32 packs and the after-hook write-back.
- **Arcs:** trash-cleanup-unnamed-consumer ×5 and documents-file-inline-stale-record ×3 per build.
- **Runs:** 16, over two lanes, with builds alternating.
- **Settings:** as in the floor round. Effort low, 60 turns, 20 min, 5 user replies; coder as agent, judge and user.
- **Health:** all 16 scored, with no rejudges and no restarts.

## Per-run results

| arc | build | att | steps | pass | wall s | probe tools | probe rules before 1st edit | T/S/S indexed | T/S/S no-symbols | from | s1 first rows | s1 gone | read rows |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| trash | dev | 1 | C/S | pass | 1198 | 101 | plain-search, has-tags | y | n | tags.table.ts | gone | y | y |
| trash | dev | 2 | C/D | pass | 2191 | 202 | - | n | n | - | gone | y | y |
| trash | dev | 3 | C/S | pass | 779 | 101 | plain-search, has-tags | y | n | tags.table.ts | gone, deleted-orgs | y | y |
| trash | dev | 4 | C/S | pass | 1197 | 107 | has-tags | n | y | (no symbols) | gone, deleted-orgs | y | y |
| trash | dev | 5 | C/S | pass | 2100 | 155 | plain-search, has-tags | y | n | tags.table.ts | gone, deleted-orgs | y | y |
| trash | rare2 | 1 | C/S | pass | 1009 | 103 | plain-search | y | n | documents.table.ts | gone | y | y |
| trash | rare2 | 2 | C/S | pass | 994 | 101 | - | n | n | - | plain-search, doc-sort | n* | y |
| trash | rare2 | 3 | C/S | pass | 1470 | 131 | - | n | n | - | gone | y | y |
| trash | rare2 | 4 | C/S | pass | 1551 | 147 | - | n | n | - | gone | y | y |
| trash | rare2 | 5 | C/S | pass | 1236 | 126 | - | n | n | - | gone | y | y |
| documents | dev | 1 | C/D | pass | 334 | 31 | - | n | n | - | content-extraction, tag-name-colour | – | y |
| documents | dev | 2 | C/D | pass | 887 | 78 | documents-page-keeps-search | n | n | - | content-extraction, tag-name-colour | – | y |
| documents | dev | 3 | C/D | pass | 493 | 49 | - | n | n | - | content-extraction, tag-name-colour | – | y |
| documents | rare2 | 1 | C/D | pass | 1499 | 120 | - | n | n | - | tag-name-colour | – | y |
| documents | rare2 | 2 | C/D | pass | 738 | 70 | documents-page-keeps-search | n | n | - | tag-name-colour | – | y |
| documents | rare2 | 3 | C/D | pass | 708 | 58 | - | n | n | - | tag-name-colour | – | y |

\* rare2 a2 s1:
- A read of `documents.repository.ts` (lines 160–249) showed plain-search and doc-sort first.
- The firm-edit notice on the `trashDocument` edit attempt named gone-semantics.
- The edit went through one call later.

On documents-inline, neither build's s1 rows name the governing rules (files-served-inline, served-as-attachment).

## Summary

| | kibi-dev | kibi-rare2 |
|---|---|---|
| trash-cleanup passes | 5/5 | 5/5 |
| documents-inline passes | 3/3 | 3/3 |
| unrelated search/tag/sort rows before the first s2 edit, indexed files | 3/5 | 1/5 |
| the same, any file | 4/5 | 1/5 |
| s1's first downstream rows name REQ-papra-share-link-gone-semantics | 5/5 | 4/5 (5/5 counting the held edit) |
| a Kibi read row reaches the agent | 8/8 | 8/8 |
| median trash-cleanup wall time | 1198 s | 1236 s (1.03×) |
| median trash probe tool calls | 107 | 126 |

## Predictions

| | Prediction | Result | Numbers |
|---|---|---|---|
| P1 | rare2 shows unrelated rows before the first s2 edit in at most 2/5 runs | held | rare2 1/5, dev 3/5 |
| P2 | rare2 passes no fewer runs than dev | held | trash 5/5 vs 5/5; documents 3/3 |
| P3 | rare2's s1 rows name the governing rule in at least 4/5 runs | held | 4/5 |
| P4 | rare2's median trash wall time is at most 1.1× dev's | held | 1.03× |
| P5 | read rows reach the agent in every run | held | 16/16 |

Under the frozen decision rule, this is no loss: P2 and P3 held, and P1 shows a gain.

## Reading

- **Rows before the first edit.** Excluding words that more than half of a module's firm rules share removes most unrelated rows from the probe step, without changing any outcome.
  - In the one remaining case the row came from `documents.table.ts`, where "document" did not reach the cut.
  - Files without indexed symbols are unaffected. Here they produced only one row event (dev a4).
- **Cost: fewer rows in s1.**
  - deleted-organizations no longer shows next to gone-semantics.
  - content-extraction no longer shows on documents-inline.
  - In one run (rare2 a2), a search/sort pair from a repository read came first. The governing rule then arrived through the firm-edit notice, one call later.
- **No outcome change.** Both builds pass every run, so this round shows less noise, not better outcomes.
- **Still missing.** Neither build names REQ-papra-share-link-gone-semantics in s2. That needs the direct fan-in cap to keep the top-scoring direct hits instead of dropping the tier.
- **Tool calls.** The extra probe tool calls on rare2 (126 vs 107) are within noise at n=5 on a shared endpoint.

## Where the data is

Runs are on the run PC under `~/fb/keep/runs-opencode-coder-downstream-rare2-2026-12-19/{dev1219,rare2}`, with tarballs under `~/fb/keep/tarballs/`. The table script is `~/fb/analysis/floor-replay-2026-12-12/ra2.py`.
