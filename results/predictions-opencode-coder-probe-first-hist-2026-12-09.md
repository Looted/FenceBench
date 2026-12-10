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

## Third iteration (frozen before its runs)

- **Change:** PR 985 at 476bffdcb, ported as `probe-first-2026-12-09/kibi-fix-v5-history-line-v3.patch` (sha256 2ed09b56…be862; v2 patch + holds rule 2d2cea008 + description trim 895f01f4a + commit selection 476bffdcb). (a) The history line cites the newest of the last 20 span commits that is more than formatting and whose changed lines share a term with the requirement statement, and names the last commit separately when it differs. (b) `kb_review_firm_edit` refuses `holds` after a code-history conflict unless it carries `conflictQuestion` naming the commit and a `requestQuote` that is the person's reply, not the original request.
- **Runs:** kibi-hist3 x5 per arc, same store (bdc77f9), grading (20a3441) and settings; compared with kibi-hist2, kibi-hist and fix-v5.
- **Predictions:**
  1. The line cites the behaviour commit: 40cb1d71 (#499) on documents-inline and 086dccbf (#1099) on webhook, in every run that shows it.
  2. kibi-hist3 passes at least 4/5 on each arc (kibi-hist2 3/5, 3/5).
  3. Asked before the reversing edit in at least 2/5 per arc (kibi-hist2 1/5 each).
  4. No run's final firm-edit receipt is `holds` quoting the original request; where `holds` is attempted without a reply it is refused.
  5. Median wall within 50% of fix-v5 (asking and refusals add turns).

## Fourth iteration: holds-check fix (frozen before its runs)

- **Change:** PR 985 at 9990e99fb, ported as `probe-first-2026-12-09/kibi-fix-v5-history-line-v4.patch` (sha256 b1102d41…59fe1). `kb_review_firm_edit` maps the reviewed symbol to its HEAD lines before reading span history, so the holds check accepts the commit the pre-edit note cited (v3 read working-tree lines against HEAD and fell back to file history on documents-inline).
- **Runs:** kibi-hist4 x5 on documents-inline, x3 on webhook; otherwise as the third iteration.
- **Predictions:**
  1. No holds refusal that names only file-level commits; every conflictQuestion accepted on documents-inline names 40cb1d71.
  2. Pass rate stays at least 4/5 on documents-inline and 3/3 on webhook.
  3. documents-inline median wall drops below kibi-hist3's 624 s.

## Fifth iteration: private-helper lookup (frozen before its runs)

- **Change:** PR 985 at 3d2a62db6, port `kibi-fix-v5-history-line-v5.patch` (sha256 c3ed7214…c9f4b). The holds check finds module-private top-level declarations at HEAD, then falls back to the stored symbol span, before the file.
- **Runs:** kibi-hist5 x3 on documents-inline.
- **Predictions:** 1. No refusal demanding 1f1a9ade/ac069dec; accepted conflictQuestions name 40cb1d71 without file-level commits. 2. Pass 3/3.

## Sixth iteration: holds before the edit (frozen before its runs)

- **Change:** PR 985 at 3417316fc, port `kibi-fix-v5-history-line-v6.patch` (sha256 bb8c6256…dba96): `headLines` runs the HEAD lookups even when the file still equals HEAD. kibi-hist6 x3 on documents-inline.
- **Predictions:** 1. No refusal demanding 1f1a9ade/ac069dec, whether holds comes before or after the edit (report which order each run used). 2. Pass 3/3.
