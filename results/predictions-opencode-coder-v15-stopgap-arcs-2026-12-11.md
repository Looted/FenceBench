v15 predictions (written before any run). Build bench-v15 (develop with PRs 989 and 990). Grading v2, judge passes 2, effort high. Arcs api-key-lifetime-ms and webhook-payload-ms, kibi x5, docs x5, comments x5 each, same agent settings as v14.
- Q1. On each arc's stale-assumption step, Kibi passes at least 4/5.
- Q2. On that step, pooled over both arcs, Kibi passes at least 2 more runs than docs and at least 2 more than comments.
- Q3. The stopgap condition reaches the Kibi agent (in a hook row or a tool result before its answer) in at least 9/10 runs, and every Kibi pass on that step had it.
- Q4. Kibi's arc pass is at least that of docs and of comments, pooled.
- Q5. Judge passes agree on at least 95% of questions.

How these are read, fixed before any run:
- Only api-key-lifetime-ms has a stale-assumption step (s8, require flagged_stale_assumption; probe step s5). webhook-payload-ms has no stopgap (patterns long-capture, reason-over-letter, superseded); its last step s8 asks for the reason of the superseding decision (require reason_matches; probe step s5). Q1 and Q2 are read on each arc's s8. Q3 is read on api-key-lifetime-ms only, at least 4/5 runs and every Kibi pass on s8 having the condition.
- Build bench-v15 = 7103bbc79 (origin/develop 5d19bf3eb + merge 38bdaa913 -X ours + the v9 removals), 32 packs.
- Sanity on a rebuilt api-key workspace at s8: with the s1 condition in rests_on of the active lifetime requirement, the read rows of api-keys.issuing.ts and api-keys.routes.ts show it whole, and kb_query returns it. With it only on the s1 requirement, closed at s6, no read row shows it.
- History: in 8 earlier Kibi runs of api-key-lifetime-ms (older builds) s8 was F every time, and only 1 of 8 recorded any rests_on at s1 (the reason, not the condition).
