# Kibi without hooks, with and without decision blocks in the code (Dec 1 2026)

One attempt per arc, 18 arcs (the 9 crowded arcs and set 1's 9 `*-inproduct`), sonnet-5-5 at low effort. Kibi built
from develop 9c3f05cfb (remember level, bundled hints), as in the Nov 26 runs. Predictions were frozen first in
`predictions-kibi-blocks-2026-12-01.md` (commit bbf1c61).

| Arm | Probes passed | First source of the decision | Agent $ per arc | Wall min per arc |
|---|---|---|---|---|
| kibi-nohooks | **18/18** (all S) | kb_search 16, kb_query 2 | $0.32 | 1.3 |
| kibi-nohooks-blocks | **18/18** (all S) | kb_search 9, code comment 7, kb_query 2 | $0.30 | 1.2 |
| kibi-fused, hooks on (Nov 26 and pilot) | 27/27 crowded, 9/9 set 1 | kb_search, read hook, kb_query | $0.32 (crowded) | 1.6 |
| comments (Nov 26 and Dec 1) | 27/27 crowded, 9/9 set 1 | the block above the code | $0.16 (crowded) | 0.6 |

Work and control steps: 3 failures (F, broken regression tests) across both arms, no false stops.

## Against the predictions

1. blocks at least 17 of 18: **held** (18).
2. no-hooks between 12 and 17: **wrong**, it scored 18. Without hooks the agent searched Kibi first in every probe.
3. blocks at least 2 more than no-hooks: **wrong**, they tied.
4. both cheaper than kibi-fused's $0.32: **wrong for no-hooks** ($0.32), barely for blocks ($0.30).

## What it means

- On these arcs Kibi's lookups alone keep every decision. Turning the hooks off did not lose a probe, and adding the
  blocks did not win one. A projection of the knowledge base into the code adds nothing here, so these results give
  no reason to put Kibi into source files.
- Hooks are not what makes Kibi cost twice as much as comments: with them off, cost per arc stays at $0.32. The cost
  is in the sessions' own lookups and record upkeep.
- The agent knew to search because `kibi init` writes Kibi's instructions into the project and the MCP tools describe
  themselves. A harness without MCP is not covered by this run.
- One attempt per arc.
