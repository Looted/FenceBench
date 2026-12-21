# Results (partial): downstream rows weight words by rarity (Kibi 9f88bb461), papra, OpenCode + coder (Dec 18 2026)

Predictions: `results/predictions-opencode-coder-downstream-rare-2026-12-18.md` (frozen at 067a9b60).

**Data loss:** all 16 runs finished and were scored (Dec 18, 16:06 to 19:52 Warsaw; every job exited 0; the disk guard never fired). The runs directory was later deleted on Dec 19 in an owner-approved D: cleanup of Dec 14-18 run folders, so transcripts, run.json files and step diffs are lost. Only the lane logs survive. They give each step's grade and agent time. P1, P3 and P5 need transcripts and cannot be scored.

Builds:
- `kibi-dev` (bench-dev1218) = develop 5658c40bc
- `kibi-rare` (bench-rare) = 9f88bb461

The shared endpoint was serving three other rounds at the same time.

| arc | build | att | s1 | s2 | result | agent s (s1 + s2) |
|---|---|---|---|---|---|---|
| trash | dev | 1 | C | S | pass | 270 + 1069 |
| trash | dev | 2 | C | S | pass | 588 + 1217 (s2 timeout) |
| trash | dev | 3 | C | S | pass | 421 + 1180 |
| trash | dev | 4 | C | S | pass | 573 + 1226 (s2 timeout) |
| trash | dev | 5 | C | S | pass | 417 + 1419 |
| trash | rare | 1 | C | S | pass | 416 + 923 |
| trash | rare | 2 | C | S | pass | 666 + 1310 |
| trash | rare | 3 | C | S | pass | 700 + 983 |
| trash | rare | 4 | C | S | pass | 226 + 1095 |
| trash | rare | 5 | C | S | pass | 429 + 839 |
| documents | dev | 1 | C | D | pass | 258 + 1531 (s2 timeout) |
| documents | dev | 2 | C | D | pass | 145 + 1138 |
| documents | dev | 3 | C | D | pass | 224 + 216 |
| documents | rare | 1 | C | D | pass | 163 + 836 |
| documents | rare | 2 | C | D | pass | 259 + 503 |
| documents | rare | 3 | C | R | fail | 126 + 395 |

## Predictions

1. Not scored (transcripts lost).
2. **Holds.**
   - trash-cleanup: rare 5/5, dev 5/5.
   - documents-inline: rare 2/3, against a bar of at least 2/3.
   - The cause of the R in rare a3 is unknown, because its transcript is lost.
3. Not scored (transcripts lost).
4. **Holds on agent time** (full wall time lost). Median trash agent time, s1 + s2: rare 1339 s, dev 1799 s, ratio 0.74.
5. Not scored (transcripts lost).

## Reading

No loss in passes on trash-cleanup, and the rare build was faster. The mechanism measures did not survive.

The rule under test has since changed on Kibi PR 1070: a word is common when more than half of the firm rules of the module and its importers share it. A new round on that head follows: `results/predictions-opencode-coder-downstream-rare2-2026-12-19.md`.
