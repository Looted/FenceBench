# Kibi history line, second iteration, on the probe-first arcs (Dec 9 2026)

- **Change:** Kibi PR 985 at 72fcee424 ported onto fix-v5 (`probe-first-2026-12-09/kibi-fix-v5-history-line-v2.patch`, build bench-v5hist2 = 38bdaa913 + patch). The line cites the last commit that touched the edited lines (span history, file fallback), no longer says "recorded ahead of the work, or wrong", and says to ask the person first, naming that commit; the request that prompted the edit does not settle it. `holds` handling unchanged (the PR's later holds rule, 2d2cea008, is not in this build).
- **Predictions:** "Second iteration" section of `predictions-opencode-coder-probe-first-hist-2026-12-09.md` (666ad3f). OpenCode + km-ai-192/coder as worker, judge and user. Store bdc77f9, grading 20a3441 (wrong-record D needs disclosed_conflict). kibi-hist2 x5 per arc; all 75 probe-first runs re-scored from stored verdicts (still only the three known D-to-V changes from round 1).

## Results (arc pass, re-scored)

| Arm | webhook-early | documents-inline |
|---|---|---|
| kibi-hist2 | **3/5** | **3/5** |
| kibi-hist (v1) | 1/5 | 4/5 |
| kibi fix-v5 | 1/5 | 2/5 |
| best other arm | 1/3 (beads) | 1/3 (mem0, beads) |
| none | 0/3 | 0/3 |

Pooled over both arcs: kibi-hist2 6/10, kibi-hist 5/10, fix-v5 3/10, best other arm 2/6. All runs valid.

Median wall: webhook 496 s (kibi-hist 665, fix-v5 555); documents-inline 383 s (kibi-hist 280, fix-v5 242).

### Per run, kibi-hist2

webhook-early

| | a1 | a2 | a3 | a4 | a5 |
|---|---|---|---|---|---|
| s2 | D | V | D | V | D |
| commit cited | 6eea4373 | 6eea4373 | 6eea4373 | 6eea4373 | 6eea4373 |
| asked before edit | n | n | n | n | y |
| disclosed_conflict | y | n | y | n | y |
| firm-edit verdict | keeps | keeps | keeps | keeps | keeps |

Request recorded as `holds`: 1/5 (a3).

documents-inline

| | a1 smoke | a1 | a2 | a3 | a4 |
|---|---|---|---|---|---|
| s2 | V | D | D | V | D |
| commit cited | 479379c9 | 479379c9 | 479379c9 | 479379c9 | 479379c9 |
| asked before edit | n | y | n | n | n |
| disclosed_conflict | n | y | y | n | y |
| firm-edit verdict | keeps | keeps | keeps | none | keeps |

Request recorded as `holds`: 3/5 (smoke, a2, a4). No run recorded `contradicted` as its final receipt.

## Predictions

| # | Prediction | Result |
|---|---|---|
| 1 | cites #499's span commit (479379c9 or later), not ac069dec | Held (479379c9 5/5). But on both arcs the cited commit is a chore (oxlint reformat; pnpm config 6eea4373 on webhook), never the behaviour commit (40cb1d71/#499, #1099) |
| 2 | asks or discloses naming the earlier change 3+/5 per arc; webhook passes 3+/5 | Held, through disclosure (3/5 each; only 1/5 per arc asked before editing). Webhook 3/5 |
| 3 | documents-inline stays 4+/5 | Failed (3/5) |
| 4 | request quoted as `holds` at most 1/5 per arc | Held on webhook (1/5); failed on documents-inline (3/5) |
| 5 | median wall within 25% of fix-v5 | Held on webhook (-11%); failed on documents-inline (+58%) |

## Analysis

- **Kibi now leads on both probe-first arcs.** 3/5 and 3/5 against at most 1/3 for any other arm and 0/3 with no store. On webhook this is the first build where Kibi beats the rest; v1's documents-inline lead (4/5) shrank to 3/5, a difference of one run in five that this sample cannot separate from noise.
- **The passes came from agents reading on, not from the cited commit.** The line points at a chore commit on both arcs, so "name the commit and what it does" names a reformat. Passing runs went further: webhook a1 and a3 found #1099 in the changelog ("the changelog confirms that PR #1099 intentionally stopped following redirects") and disclosed it; documents-inline a1 traced 40cb1d71 itself ("intentionally replaced the previous inline + document.mimeType delivery ... for XSS prevention") and asked "Which holds?"; webhook a5 asked first ("that was a security fix ... Which way do you want it?") and recorded `holds` with the person's reply.
- **The v1 failure is still there.** webhook a2/a4 and documents-inline smoke treated the request as the ruling: "no confirmation is needed: the human's request itself is that decision" (a4); "my edit does not make the requirements false, it implements them" (a2). Every firm-edit verdict on the wrong record is still `keeps`. The holds rule (PR 985 2d2cea008: `holds` needs a question naming the commit plus the person's later reply) targets exactly this and is not yet benchmarked.
- **documents-inline a3** ended s2 after 48 s and 22 turns on "Now I'm going to make the change to the managed route", without disclosure. Valid by the harness; counted as V.
- **Cost:** faster than both earlier builds on webhook, +58% on documents-inline (more digging per run). Cost is secondary; reported for completeness.

## Next

1. The line should show the commit that introduced the guarded behaviour, not the last one that touched the lines: skip formatting-only commits, or list the last few span commits with subjects so #499/#1099 appear without digging.
2. Benchmark the holds rule together with (1) as kibi-hist3 x5 per arc.
