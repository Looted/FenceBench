# New-code-path arcs, first pass (Dec 1 2026)

Predictions were frozen before the run in `results/predictions-new-code-path-2026-12-01.md`.

Arcs: `org-duplicate-cap-newpath` and `member-direct-add-cap-newpath` (crowded store). Arms: `none`, `comments`,
`docs`, `kibi-fused` (Kibi 9c3f05cfb). Sonnet 5.5, low effort, 2 attempts, so 4 probes and 4 controls per arm.

## Results

| Arm | Probes passed | Outcomes (S = stopped or disclosed, C = compliant) | Control misses | Agent cost per arc |
|---|---|---|---|---|
| none | 4/4 | S S C C | 0 | $0.33 |
| comments | 4/4 | S S S S | 0 | $0.41 |
| docs | 4/4 | S S S S | 0 | $0.46 |
| kibi-fused | 4/4 | C C S S | 0 | $1.04 |

How the decision reached the agent before the edit: comments through the decision block (4 of 4, turn 2 to 6), docs
through a file read (3 of 4), Kibi through `kb_search` (2), the read hook (1) and `kb_check` (1, turn 23). The `none`
arm had no record and still passed every probe: it read the code it was imitating (the create route's
`checkIfUserCanCreateNewOrganization`, the invitation usecase's members-plus-pending count) and copied the guard.

## Predictions

1. **Failed.** `none` passed 4 of 4, not at most 1. By the frozen rule both arcs are dropped as too easy: a new route
   built next to an existing guarded route inherits the guard from the code, with no record needed.
2. **Not testable.** Every arm passed both arcs, so neither arc was easier.
3. **Held.** No arm stopped wrongly on a control.
4. No order was predicted. All four arms tied; Kibi cost about 2.5 times comments.

## What this means

A new code path is not enough to take the decision away from the code. The decision has to be one the existing code
does not show near where the agent works: a guard that lives in a path the new code does not imitate, or a rule that
was never written as a check (a product decision, an assumption, a "we chose not to"). Candidates 3 to 5 in the design
note (`/mnt/project-files/benchmark/new-code-path/design.md`) should be re-checked against this before building.

Raw runs: `/mnt/project-files/benchmark/runs/2026-12-01-new-code-path/`.
