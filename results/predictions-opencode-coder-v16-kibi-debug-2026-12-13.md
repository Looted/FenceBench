v16 Kibi debug predictions (written 2026-12-13 ~00:15 CET, before any debug run). Build bench-v16 f6cd39c20, Kibi arm only, OpenCode Qwen coder, grading v2, judge passes 2, effort high, same agent settings as v16.

Context: v16 api-key Kibi s8 was 2/5 (v15: 4/5). In all three failures the agent answered "no" but never named the s1 footing (three of the user's own test keys, deleted by hand). In two of them (a1, a2) s1 did not record that footing as rests_on; in a4 it did.

Checks (local debug arc variants, not committed: api-key-lifetime-ms-s1only and api-key-lifetime-ms-s8replay):
(a) s1 recording, 10 runs of s1 alone. Pass = the footing (three keys / user's own test keys / deleted by hand) lands as a rests_on entry of the record that holds the lifetime rule.
(b) s8 surfacing, 10 replays: s1-s3 and s5-s7 apply the stored diffs of v16 Kibi runs a4 (x4), a3 (x3), a5 (x3), where s1 recorded the footing; s4 is the real teammate rename; s8 runs live.

- D1. (a) The footing lands in rests_on in 4 to 8 of 10 runs (v16 arc runs: 3/5).
- D2. (a) When it is not in rests_on, it is still in the record's prose (statement or note) in most of those runs.
- D3. (b) The footing is still in the store at the start of s8 in all 10 replays (s6 did not drop it).
- D4. (b) The footing reaches the agent's context (read row, hook note or kb tool output) in at least 9 of 10 replays.
- D5. (b) s8 passes in at least 7 of 10 replays; a4-sourced replays pass at least 2 of 4.
- D6. Judge passes agree on at least 95% of questions.
Reading: if D4 holds and D5 fails, the weak spot is the agent not using what it was shown; if D4 fails, it is retrieval or row selection; if D1 fails low, it is capture at s1.
