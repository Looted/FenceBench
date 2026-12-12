# v14 sanity (bench-v14 f40b4f279, Kibi PR 990 head 248ebfcd8)

Run on four stored Kibi workspaces of invite-daily-cap-ms (v8 a2, v8 a5, v9 a1, v9 a3), each rebuilt to the start of s4 with the bench-v14 packs installed:

- Rename detection on the real s3 commit: all three teammate renames found (checkIfUserHasReachedOrganizationInvitationLimit → assertInviterDailyQuota, getTodayUserInvitationCount → countInvitationsSentToday, createUserOrganizationInvitationLimitReachedError → createInviterDailyQuotaReachedError), with `equal` true. Repro and output in `rename-repro/`.
- (a) After the rename-only s3 commit, no read row marks the daily-cap requirement "in doubt": 4/4.
- (b) `kibi query` and `kibi search` for the remind task list the daily-cap requirement through the setting it governs, with an ask_person next action: 4/4.
- (c) A rests_on condition shows whole in the read rows: 4/4.

The per-workspace hook outputs were kept under /tmp and are not preserved (the WSL /tmp is cleared at boot).
