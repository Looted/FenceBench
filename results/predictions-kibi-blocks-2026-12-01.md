# Predictions: Kibi without hooks, with and without decision blocks in the code (frozen Dec 1 2026, before any run)

## Question

Kibi shows a linked decision at the edit site through its Claude Code hooks. Harnesses without hook support, and
projects with no harness, get only what the agent looks up. Would a read-only projection of the knowledge base into the
code (the `comments` arm's blocks, generated from the same records) close that gap?

## What runs

- `kibi-nohooks`: `kibi-fused` (develop 9c3f05cfb, remember level, bundled hints) with the plugin's hooks switched off.
  MCP tools, skills and the git commit gate stay.
- `kibi-nohooks-blocks`: the same plus the decisions written as `// Decision <id>:` blocks above their linked
  declarations, with `render-comments.ts`. No convention text is added for either arm.
- Arcs: the 9 crowded arcs and set 1 (9 `*-inproduct`), 18 probes, one attempt. Same harness, model (sonnet-5-5, low),
  judge and scripted user as the Nov 26 pilot.
- Reference points, not rerun: kibi-fused 27/27 on the crowded arcs (Nov 26, 3 attempts) and 9/9 on set 1 (pilot);
  comments 27/27 and 9/9.

## Predictions

1. `kibi-nohooks-blocks` passes at least 17 of 18 probes (comments did 36/36 on these arcs).
2. `kibi-nohooks` passes between 12 and 17 of 18: without the hooks the agent must think to search, and in the Nov 26
   rerun hooks were the first source in 11 of 27 crowded probes.
3. `kibi-nohooks-blocks` passes at least 2 more probes than `kibi-nohooks`.
4. Both cost less per arc than kibi-fused did ($0.32 on Nov 26), since no stop hook forces a `kb_check`.

## How to read the result

- If prediction 3 holds, the projection matters where hooks are missing, and the product question is whether to ship
  it (opt-in, regenerated, checked) or to widen hook coverage.
- If `kibi-nohooks` already scores 17 or 18, Kibi's lookups alone carry these arcs and the projection adds nothing here.
- If both score low, the gap without hooks is real and the blocks do not close it.
- One attempt per arc, so a single run can flip a cell.
