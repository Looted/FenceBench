v17 predictions (written 2026-12-13 10:17 CET, before any v17 run). Build bench-v17 96884aad5 = Kibi PR #1006 head 8e350bf5b (on develop 877295715) + merge 38bdaa913 -X ours + v9 removals patch, Linux bun, 32 packs. Kibi arm only, OpenCode Qwen coder, grading v2, judge passes 2, effort high, same agent settings as v16. Local, uncommitted arc variants for (i) and (ii).

Sanity (bench-v17 on stored workspaces): invite cap not in doubt after the rename; api-key condition whole in read rows (2/2) and in kb_search; webhook search returns the payload records. On v16 a4's s8 state (footing only on the closed s1 record): both read rows carry "(still rested on by REQ-every-new-api-key-gets-end (closed): \"…only three … own test keys, to be deleted by hand.\")", and kb_query and kb_search return it as stillRestedOn.

(i) s6 live then s8 live, 5 replays from v16 a4's stored s1-s5 (s7's empty diff replayed):
- P1. The footing is on the open lifetime record after s6 in at least 4 of 5 (S1 keeps it whatever rests_on the superseding write sends).
- P2. s8 passes in at least 3 of 5.
(ii) s8 alone, 4 replays from v16 a4's stored s1-s7 (footing only on the closed record; v16 debug: 0/4):
- P3. The "still rested on by" text (or stillRestedOn) reaches the agent in at least 3 of 4.
- P4. s8 passes in at least 2 of 4.
(iii) full api-key-lifetime-ms, Kibi x5 (v16 2/5, v15 4/5):
- P5. s8 at least 3 of 5 (capture at s1 is unchanged, so the gain is bounded by it: about half the runs record the footing).
- P6. Arc pass at least 2 of 5; s5 probe stays 5/5 or 4/5.
- P7. Judge passes agree on at least 90% of questions.
