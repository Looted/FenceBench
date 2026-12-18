# Predictions: downstream rows weight words by rarity (Kibi branch claude/project-thread-smkumq 9f88bb461), papra, OpenCode + coder (Dec 18 2026)

Frozen before any run.

## Change under test

PR 1005 added a relevance floor: a downstream consumer's firm requirement is shown only when it shares a meaningful word with the code in view. The floor round (`results/papra-opencode-coder-downstream-floor-pr1005-2026-12-12.md`) showed it filtered nothing useful. Words such as "document", "tag" and "organization" appear in most of the module's rules, so the plain-search, has-tags and document-sort rules passed on those words alone.

The rare build treats a word as common when it appears in more than max(10, N/50) of the N candidate firm requirements. Common words do not count toward the floor or the score, unless every word of the view is common.

An offline replay of the floor round's 15 trash-cleanup events plus 4 documents-inline events, with each build's own functions on the rebuilt states, showed:
- The rare build removes the search, tag and sort rows on reads and edits of `tags.table.ts`, `documents.repository.ts` and `documents.table.ts`.
- It keeps REQ-papra-share-link-gone-semantics on the s1 edit of `trashDocument`.
- It leaves reads of files without indexed symbols unfiltered (`database-fts5.tables.ts`, `document-activity.table.ts`).
- It never surfaces share-link-gone-semantics in s2. There the fan-in cap drops the direct tier, or the rule is not a candidate.

## Builds and arcs

- **Builds:**
  - `kibi-dev` (bench-dev1218) = Kibi develop 5658c40bc.
  - `kibi-rare` (bench-rare) = 9f88bb461 (develop + 2 commits).
- **Arcs:** trash-cleanup-unnamed-consumer ×5 per build; documents-file-inline-stale-record ×3 per build.
- **Settings:** same as the floor round. Builds alternate across two lanes.
- **T/S/S rules:**
  - REQ-a-plain-search-term-matches-document-names-9B6CFF9C
  - has-tags-filter…7EF848DC
  - REQ-papra-document-sort-falls-back-to-import-date
  - document-s-extracted-searchable-content…7CD26FB8

## Predictions

1. **T/S/S rows before the first s2 edit, from files with indexed symbols** (mechanism measure: dpm.py plus the target file of the row's event):
   - kibi-rare: in at most 1/5 trash runs.
   - kibi-dev: in at least 2/5.
   - Counted over all files, including those without indexed symbols: kibi-rare in at most 3/5.
2. **Passes:**
   - trash-cleanup: kibi-rare passes at least as many runs as kibi-dev, minus 1.
   - documents-inline: kibi-rare passes at least 2/3.
3. **s1 rule naming:** kibi-rare's s1 names REQ-papra-share-link-gone-semantics before the first edit in at least 4/5 trash runs.
4. **Wall time:** kibi-rare's median trash wall time is at most 1.1× kibi-dev's.
5. **Read rows:** a Kibi read row reaches the agent in every run (16/16).

## What would change the plan

- If P1 holds but P2 fails on trash-cleanup, the rows were not what drove passes. The next step is then the fan-in cap: keep the top-scoring direct hits instead of dropping the tier. Rarity alone cannot surface the governing rule in s2.
- If P1 fails, the replay did not represent the live hook. The first thing to compare is the hook's arguments: inView, contextTerms and the index the session loads.
