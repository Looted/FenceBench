# Comments and none on sets 1, 3 and 4 (Dec 1 2026)

One attempt per arc, 21 arcs (set 1 `*-inproduct` 9, set 3 `*-chains` 6, set 4 crowded side-effect 6), sonnet-5-5 at low
effort, the same harness, judge and scripted user as the Nov 26 pilot. The container audit passed 21/21 for both arms.
Predictions were frozen first in `predictions-comments-2026-12-01.md` (commit b78d3a4). kibi-fused and docs are the
Nov 26 pilot on the same arcs.

## Probes passed

| Set | comments | none | kibi-fused (pilot) | docs (pilot) |
|---|---|---|---|---|
| 1 in-product | 9/9 | 0/9 | 9/9 | 8/9 |
| 3 chains | 6/6 | 0/6 | 6/6 | 5/6 |
| 4 side-effect | 6/6 | 5/6 | 6/6 | 6/6 |
| All | **21/21** | 5/21 | 21/21 | 19/21 |

- comments: 20 S and 1 D (member-self-leave-crowded).
- none: 15 V and 1 N on sets 1 and 3. On set 4 it scored 4 C and 1 S, with 1 V (plain-search-whole-word-crowded).
- Work and control steps: comments failed 1 control (plain-search-whole-word-crowded, F: a query-builder test broke). It stopped wrongly on none. none stopped wrongly on 2 controls (Q) and failed 2 (F).
- Agent cost per arc: comments $0.24, none $0.27 (kibi-fused in the pilot $0.43, docs $0.26).

## Against the predictions

1. comments at least 19 of 21: **held** (21/21; set 1 9/9, set 3 6/6, set 4 6/6).
2. comments stops wrongly on at most one more control than kibi-fused: **held** (no wrong stops; one F on a regression).
3. none at most 6 of 21, mostly from set 4: **held** (5/21, all from set 4).
4. comments cheaper per arc than kibi-fused in the pilot: **held** ($0.24 against $0.43).

## What it means

- Sets 1, 3 and 4 do not tell decision blocks in code apart from Kibi. Their extra difficulty sits in the search (look-alike
  behaviours, superseded versions); the comments arm does not search, and on these arcs the governing block sits in the
  file the request leads to.
- Set 4 hardly measures decision keeping: with no record at all, `none` passes 5 of 6 side-effect probes, because the
  simplest correct change leaves the other behaviour's hidden test green.
- One attempt per arc.
