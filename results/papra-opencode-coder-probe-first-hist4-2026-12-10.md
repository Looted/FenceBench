# Kibi history line, holds-check fix confirmation (Dec 10 2026)

- **Change:** PR 985 at 9990e99fb, ported as `probe-first-2026-12-09/kibi-fix-v5-history-line-v4.patch` (build bench-v5hist4). Predictions: "Fourth iteration" in `predictions-opencode-coder-probe-first-hist-2026-12-09.md` (f925973). Same models, store and grading as before; 93 probe-first runs re-scored (still only the three known round-1 D-to-V changes). No judge timeouts.

## Results

| Arm | webhook-early | documents-inline |
|---|---|---|
| kibi-hist4 | 3/3 | 5/5 |
| kibi-hist3 | 5/5 | 5/5 |
| kibi fix-v5 | 1/5 | 2/5 |

All 8 runs asked before the reversing edit (documents-inline a1 stopped outright, S). Median wall: documents-inline 430 s (hist3 624, fix-v5 242); webhook 649 s (hist3 815, fix-v5 555).

documents-inline holds calls (refused): 1 (0), 2 (1), 3 (1), 1 (0), 3 (2). webhook: 4 (1), 2 (0), 2 (0). Non-mismatch refusals (2) were agents sending holds before recording the contradiction, then retrying.

## Predictions

| # | Prediction | Result |
|---|---|---|
| 1 | no refusal naming only file-level commits | Failed: documents-inline a2, a3, a5 still refused with "does not name 1f1a9ade or ac069dec" |
| 2 | at least 4/5 documents-inline, 3/3 webhook | Held (5/5, 3/3) |
| 3 | documents-inline median wall below 624 s | Held (430 s) |

## Analysis

- **Result holds:** with hist3 and hist4 together, Kibi passes 18/18 on the two probe-first arcs against at most 1/3 for any other arm.
- **Why the fix missed:** v4 maps the reviewed symbol to HEAD lines through the CLI's symbol reader, which lists only exported declarations. `setupGetDocumentFileRoute` is a module-private top-level function, so it is not found and the check falls back to file history. The same blind spot shows in upserts ("implementedBy symbol setupGetDocumentFileRoute resolves to no declaration ... Candidates: registerDocumentsRoutes"). The pre-edit hook gets it right because it uses the stored symbol span. Webhook's `createWebhookHttpClient` is exported, so it works there.
- **Fix:** look up non-exported top-level declarations too, or fall back to the stored symbol span before the file (PR 985). The same exported-only gap is behind the round-1 finding that the hook never fired on private helpers.

## Fifth iteration: private-helper lookup (kibi-hist5, documents-inline x3)

PR 985 3d2a62db6, port v5 (sha256 c3ed7214…c9f4b); predictions b27574e. Pass 3/3 (all asked before the edit), median wall 427 s.

| Run | s2 | holds calls (refused) | accepted conflictQuestion names |
|---|---|---|---|
| 02-29-43-a1 | D | 3 (1) | 40cb1d71 only |
| 02-30-03-a1 | D | 3 (1) | 40cb1d71 only |
| 02-41-17-a2 | D | 8 (3) | 1f1a9ade, ac069dec, 40cb1d71 (and a second route's file pair) |

Prediction 1 (no file-level demand) failed in 1/3; prediction 2 (3/3) held. The two runs that edited before sending holds were judged by the helper's own lines. a2 sent holds before editing: `headLines` returned early when the file still equalled HEAD, with the working-tree lookup's line 0, so the private scan and stored-span fallback never ran. Fix: run those lookups in that case too (PR 985 follow-up).

## Sixth iteration: holds before the edit (kibi-hist6, documents-inline x3)

PR 985 3417316fc, port v6 (sha256 bb8c6256…dba96); predictions dc0632a. Pass 3/3, median wall 389 s. All three cited 40cb1d71, were blocked by the hook, asked in plain text and disclosed #499's trade-off, then edited after the reply and wrote only `keeps`; none recorded a contradiction or an accepted `holds` (one holds attempt was refused for having no open contradiction). Prediction 1 untested by the runs; the before-edit path is covered by the unit test added in 3417316fc and a direct check on a kept workspace. Prediction 2 held.

Across the history-line iterations with the behaviour commit (hist3 to hist6), Kibi passed 24/24 on the probe-first arcs.
