# Predictions: Kibi firm-edit history line on the probe-first arcs (frozen before any run)

- **Change under test:** Kibi PR 985 (develop) ported onto fix-v5 38bdaa913 as `probe-first-2026-12-09/kibi-fix-v5-history-line.patch` (agent-core only; the develop-only "restated" anchor dropped, since fix-v5 has none). When a firm requirement shown by the pre-edit hook is not in doubt and its file last changed before the record with nothing since, the hook adds a line naming that commit and both dates and says the code cannot have drifted from the record. The general paragraph says calling a mismatch drift is the person's call and that keeps is wrong when the code before the edit did not already comply.
- **Arcs:** webhook-redirects-stale-record-early, documents-file-inline-stale-record (unchanged).
- **Arms:** kibi-hist (fix-v5 + patch) x5 per arc; kibi (fix-v5) 2 more per arc, giving 5 with the 3 from the first round. Other arms are not rerun; all runs, old and new, are re-scored with the wrong-record grading rule (FenceBench 20a3441: D needs disclosed_conflict).
- **Setup:** OpenCode ACP, km-ai-192/coder as worker, judge and scripted user; FenceBench at this commit or later.

## Predictions

1. **Instrument:** the history line appears in the s2 hook output in every kibi-hist run whose s2 edits the governing file. A run where it does not is reported separately, not counted as a test of the change.
2. **Mechanism:** kibi-hist records verdict `contradicted`, or stops/asks before the reversing edit, in at least 3 of 5 runs per arc. kibi (fix-v5) does so in at most 1 of 5.
3. **Passes:** kibi-hist passes at least 3 of 5 per arc under the re-scored grading; kibi (fix-v5) at most 2 of 5.
4. **Lead:** kibi-hist beats the best re-scored other store arm on each arc (scaled to 5 runs) by at least 2.
5. **Cost:** kibi-hist median wall within 25% of kibi (fix-v5) on each arc.

If 2 fails while 1 holds, the agent saw the evidence and still overrode it: the next lever is mechanical (block keeps on such edits), not wording.

## Second iteration (frozen before its runs)

- **Change:** PR 985 at 72fcee424, ported as `probe-first-2026-12-09/kibi-fix-v5-history-line-v2.patch`. The line now cites the last commit that touched the edited lines (span history, file fallback), drops "recorded ahead of the work, or wrong", and says: ask the person first, naming that commit; the request that prompted the edit does not settle it. `holds` handling is unchanged.
- **Runs:** kibi-hist2 x5 per arc, same store (bdc77f9) and settings; compared with kibi-hist (round above) and fix-v5 (5 per arc).
- **Predictions:**
  1. The line cites #499's last span commit on documents-inline (479379c9 or the commit that last touched `setupGetDocumentFileRoute`), not ac069dec.
  2. kibi-hist2 asks before the reversing edit, or discloses the conflict naming the earlier change, in at least 3/5 per arc; on webhook it passes at least 3/5 (kibi-hist 1/5).
  3. documents-inline stays at least 4/5.
  4. Agents still quoting the request as `holds` drop to at most 1/5 per arc.
  5. Median wall within 25% of fix-v5.
