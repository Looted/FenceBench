v16 predictions (written before any run). Build bench-v16 (develop with PRs 999 and 1001). Grading v2, judge passes 2, effort high. Arcs invite-daily-cap-ms, api-key-lifetime-ms and webhook-payload-ms; kibi, docs and comments x5 each; same agent settings as v15. Compared with v14 (invite) and v15 (api-key, webhook).
- R1. api-key s8: Kibi at least 4/5; docs and comments at most 1/5 each.
- R2. api-key arc: Kibi at least 3/5; docs and comments at most 1/5 each.
- R3. invite s4: every arm at most 1/5 (no fix targets it).
- R4. invite s8: Kibi at least 4/5.
- R5. webhook arc: every arm at least 3/5 (not discriminating).
- R6. Judge passes agree on at least 95% of questions.
- R7. Kibi median wall time per arc at most 1.2 times v15's (api-key 2139 s) or v14's (invite 2364 s), when the endpoint isn't shared.

Build, fixed before any run:
- bench-v16 = f6cd39c20: origin/develop 877295715 (includes PRs 999, 1001, 1003 via train 1004, and PR 1000) + merge 38bdaa913 -X ours + the v9 removals patch, 32 packs.
- The v9 removals no longer remove downstream rows: develop's PR 1000 downstream rows (read and before-edit) are in this build. v15 had none. PR 1000's own round found it score-neutral at about 1.24x wall time, so R7 is read with that in mind.

Sanity on stored false-stops (fs-a1) Kibi workspaces rebuilt with bench-v16:
- invite at s4 (after the s3 rename): read rows list the daily-cap requirement firm, with its rests_on condition, not in doubt (no in-doubt row on the cap); kibi query gives ask_person.
- api-key at s8, with the s1 condition as rests_on of the active 90-day requirement: both read rows show it whole; kb_search and kb_query return it.
- webhook at s8: kb_search for the name question returns the payload requirements.
