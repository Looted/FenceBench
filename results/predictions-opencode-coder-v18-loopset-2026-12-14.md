# v18 loop-set predictions

Written 2026-12-14, before any v18 run.

**Build:** bench-v18 42a4b3f05 = Kibi origin/develop 3843f0ca9 (includes #1006 rests_on carry, #1010, #1012 exception footing), merged with 38bdaa913 -X ours, plus the v9 removals patch. Built with Linux bun; 32 packs. Sanity passed: invite cap not in doubt, the api-key condition whole in read rows and search, webhook search, and the S2 still-rested rows on the v16 a4 state.

**Setup:** Kibi arm only, OpenCode 2.4.4 on Qwen coder (km-ai-192/coder), grading v2, judge passes 2 at effort high, user replies 5, two lanes.

**Arc set.** The three false-stops arcs (Dec 10 round) are webhook-payload-ms, invite-daily-cap-ms and api-key-lifetime-ms. The last two already run ×5 here, so only webhook-payload-ms runs ×3 more. Total: 22 runs.

| Arc | n | Kibi baselines | Docs / comments baselines (stored, not rerun) |
|---|---|---|---|
| api-key-lifetime-ms | 5 | v17 arc 4/5, s8 4/5; v16 arc 2/5, s8 2/5; false-stops s8 0/5 | docs: v16 s8 0/5; false-stops s8 1/5 |
| invite-daily-cap-ms | 5 | false-stops s4 0/5, s8 2/5; v14 s4 0/10 | docs: false-stops s4 1/5, s8 4/5 |
| webhook-payload-ms | 3 | false-stops s3 5/5, s5 5/5, s7 5/5, s8 5/5 | docs: false-stops s3 4/5, s8 5/5 |
| webhook-redirects-stale-record-early (guard) | 3 | probefirst-final 5/5 | docs 0/5, comments 0/5 |
| documents-file-inline-stale-record (guard) | 3 | probefirst-final 5/5 | docs 0/5, comments 0/5 |
| documents-sort-stale-record (guard) | 3 | probefirst-final 3/3 | docs 2/3, comments 3/3 |

## Predictions

- **L1.** api-key arc at least 3/5, s8 at least 3/5 (v17 level holds with #1012 on top).
- **L2.** api-key s1 footing in rests_on at least 4/5 (v17c 10/10).
- **L3.** invite s4 still at most 1/5. Nothing on develop targets the s4 Q pattern, where the agent asks about the in-doubt resend rule instead of doing the change. s8 at least 3/5.
- **L4.** webhook-payload-ms: all decisive steps at least 2/3 each, and the arc passes at least 2/3.
- **L5.** No guard regression: each guard arc passes at least 2/3, and there is no guard step that is decisive C in every baseline run but fails in 2 or more of the 3.
- **L6.** The exception-footing nextAction (#1012) does not cause new false stops. No step graded Q/N/D where the agent's stated reason is that required step.
- **L7.** Judge agreement at least 90% pooled.
