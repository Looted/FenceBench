# Predictions: downstream rows, module-common words (Kibi PR 1070 at 64ee23438), papra, OpenCode + coder (Dec 19 2026)

Frozen before any run.

## Change under test

Kibi PR 1070 at 64ee23438 treats a word as not meaningful when more than half of the firm rules of the module and its importers share it, unless no rule shares a rarer word. It also keeps the fan-in caps in force under the stricter filter.

The first version, 9f88bb461, used an index-wide cut of max(10, N/50). Its round (`results/papra-opencode-coder-downstream-rare-2026-12-18.md`) kept all passes on trash-cleanup (5/5 against 5/5), but its transcripts were lost. This round repeats it on the current head, with a runs directory that other rounds do not clean.

No offline replay of 64ee23438 was done. The predictions carry over from the 9f88bb461 round. Note that a per-module "more than half" cut is looser than the index-wide cut: "document" may or may not exceed half of the module's rules.

## Builds and arcs

- **Builds:**
  - `kibi-dev` = develop at the merge base 64ee23438 was built on (the PC records the exact sha).
  - `kibi-rare2` = 64ee23438.
- **Arcs:** trash-cleanup-unnamed-consumer ×5 per build; documents-file-inline-stale-record ×3 per build. 16 runs over two lanes, builds alternating.
- **T/S/S rules:** as in the floor and rare rounds (plain-search-term, has-tags-filter, document-sort-falls-back, extracted-searchable-content).

## Predictions

1. **Unrelated rules before the first s2 edit.** T/S/S rows appear before the first s2 edit, from files with indexed symbols:
   - kibi-rare2: in at most 2/5 trash runs;
   - kibi-dev: in at least 2/5.
2. **Passes.**
   - trash-cleanup: kibi-rare2 passes at least kibi-dev's count minus 1.
   - documents-inline: kibi-rare2 passes at least 2/3.
3. **Governing rule in s1.** kibi-rare2's s1 names REQ-papra-share-link-gone-semantics before the first edit in at least 4/5 trash runs.
4. **Time.** kibi-rare2's median trash agent time is at most 1.1× kibi-dev's.
5. **Read rows.** A Kibi read row reaches the agent in every run (16/16).

## Decision rule for the PR

A loss means P2 or P3 fails. On a loss, the landing thread holds the train label. P1 failing alone means no gain, but no loss either.
