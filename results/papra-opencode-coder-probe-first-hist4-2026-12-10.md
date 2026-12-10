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
