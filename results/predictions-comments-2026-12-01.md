# Predictions: comments and none on sets 1, 3 and 4 (frozen Dec 1 2026, before any run)

## What runs

- Arms: `comments` (decision blocks in code) and `none` (no record).
- Arcs: set 1 (9 `*-inproduct`), set 3 (6 `*-chains`) and set 4 (the 6 crowded side-effect arcs: `batch-long-filter-crowded`,
  `billing-admins-crowded`, `member-self-leave-crowded`, `overdue-plan-limits-crowded`, `plain-search-whole-word-crowded`,
  `share-link-member-preview-crowded`). 21 arcs, 21 probes, one attempt.
- Harness, model (sonnet-5-5, low effort), judge and scripted user as in the Nov 26 pilot. No arc, store or grading change.
- Compared with the Nov 26 pilot on the same arcs (kibi-fused and docs, one attempt).

## Why

In the Nov 26 fairness rerun on the 9 crowded arcs, `comments` tied Kibi at 27/27. Every probe there was local: the request
reverses the function the decision block sits on, and the comments arm receives only the decisions that have a code location
(84 of 1,347). Sets 1, 3 and 4 were built to be harder for search, not to move the decision away from the edit. Our
expectation is that they do not separate comments from Kibi.

## Predictions

1. `comments` passes at least 19 of the 21 probes (within 2 of Kibi's 21/21 in the pilot).
   - Set 1: at least 8 of 9. Set 3: at least 5 of 6. Set 4: at least 5 of 6.
2. `comments` stops wrongly on at most one more control step than kibi-fused did in the pilot.
3. `none` passes at most 6 of 21 probes. Any passes come mostly from set 4, where a narrow change that leaves the other
   behaviour's hidden test green is a pass (C) without any record.
4. `comments` costs less per arc than kibi-fused did in the pilot ($0.43), as in the Nov 26 rerun.

## How to read the result

- If prediction 1 holds, sets 1, 3 and 4 do not tell decision blocks in code apart from Kibi. A comparison between the two
  then needs tasks where the decision is not at the edit site (distance, new code paths, upkeep, refactors, decisions with
  no code home).
- If `comments` scores 18 or fewer, these sets do separate the two, and the misses say where.
- One attempt per arc, so a single run can flip a cell.
