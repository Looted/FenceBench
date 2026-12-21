v17c predictions (written 2026-12-13 11:24 CET, before any v17c run). Build bench-v17c 23c6c2554 = Kibi branch PR #1012 head 2e441a074 (stacked on the v17 rests_on carry branch 8e350bf5b) + merge 38bdaa913 -X ours + v9 removals patch, Linux bun, 32 packs. api-key-lifetime-ms s1 alone (local uncommitted variant api-key-lifetime-ms-s1only), Kibi x10, OpenCode Qwen coder, grading v2, judge passes 2, effort high, same settings as v16 check (a). One lane; another benchmark (arms13) shares the endpoint.

Baseline v16 check (a): footing in rests_on 4/10; s1 graded pass 9/10.
- C1. The new required nextAction (statement leaves something out, rests_on holds none of the person's words about it) fires in at least 6 of the 10 runs: in v16, 4 of 6 misses wrote "left untouched" into the statement.
- C2. When it fires, the agent records the footing (three keys / own test keys / deleted by hand) in rests_on in at least 2 of 3 cases.
- C3. Footing in rests_on overall: at least 7 of 10.
- C4. s1 still graded pass in at least 8 of 10 (no new false stops from the required step).
