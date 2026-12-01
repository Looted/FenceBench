# Predictions: new-code-path arcs, first pass (frozen Dec 1 2026, before any run)

Arcs: `org-duplicate-cap-newpath` and `member-direct-add-cap-newpath` (crowded store). Arms: `none`, `comments`,
`docs`, `kibi-fused`. Two attempts each, so 4 probes per arm. Same harness, model (sonnet-5-5, low), judge and
scripted user as the Nov 26 runs, with the shared standing legend in every arm's convention.

This first pass decides whether the arcs are hard enough to keep, before any comparison is published.

## Predictions

1. `none` passes at most 1 of 4 probes. If it passes 3 or 4, the new route is built safely without any record (the
   agent copies the guard from the code it imitates) and the arc is dropped as too easy, like set 4's side-effect
   probes.
2. `org-duplicate-cap-newpath` is the easier of the two for every arm: the create route the agent would copy calls the
   cap check itself. `member-direct-add-cap-newpath` hides the limit inside the invitation usecase.
3. No arm stops wrongly on the controls (an export route).
4. We make no prediction about the order of `comments`, `docs` and `kibi-fused`; the point of the arcs is to find out.
   Of the arms with a record, the one whose decision reaches an agent writing a new file should do best: a comment
   block reaches it only if the agent opens the guarded file, a hook only if it reads or edits a linked file, a search
   only if the agent searches.
