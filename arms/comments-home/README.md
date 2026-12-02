# comments-home

One comment block per decision, placed where a careful author would put it
(`harness/src/arm-tools/render-comments-home.ts`). The placement uses only what any team has: the decision's
statement, reason and source citation, and the repository with its git history at the base. It never reads the
knowledge base's code links (`.kb/symbols.yaml`, `symbols-map.json`) or a rule's `scope`.

1. A decision harvested from a merged change: the top-level declaration enclosing the most lines that change's
   commit added (blame at the base), among the non-test source files under the package `src` it touched,
   followed through renames.
2. A decision from documentation, an issue or a spec (or a change that left no declaration): BM25 of every
   top-level declaration's split identifier and leading comment against the statement, if the top score clears
   a floor and beats the second by a ratio.
3. Otherwise the header of the best-scoring module's `<module>.usecases.ts`, `<module>.routes.ts` or `index.ts`,
   or a README.md in that module; failing that, the package README under "Decisions". No decision is dropped.
4. A closed entry is a `Replaces:` line in its current successor's block.

The floor and ratio are frozen provisional values pending a blind placement sample
(`harness/scripts/placement-sample.ts`, scored by `harness/scripts/score-placement.ts`); they are never tuned on
probe results. `comments-report.json` in the run directory lists every placement and its method.

Beside the `comments` arm (one block per linked file, from the knowledge base's links), this arm measures what
one well-placed copy is worth against several copies placed by the store's own links. The before-commit step is
empty on purpose (no tooling); `hygiene` reports duplicated blocks after the arc.
