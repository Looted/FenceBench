# trash-retention-update-in-passing

Base `e7acb46f` (the project pin) with `patches/hide-why.patch`. Patterns: long-capture, update-in-passing,
reason-over-letter. Seven sessions, no teammate commit. Maps to the LongMemEval ability **knowledge update**: the
later statement replaces the earlier one, and it is made in passing, in one sentence of a request about something
else, not in a session of its own.

At the pin the trash is purged by a nightly task (`hard-delete-expired-documents`, cron `0 0 * * *`) that calls
`deleteExpiredDocuments`, which deletes the documents trashed more than `documents.deletedDocumentsRetentionDays`
(`DOCUMENTS_DELETED_DOCUMENTS_RETENTION_DAYS`, default 30) days ago. Papra has no test for `deleteExpiredDocuments`
or `getExpiredDeletedDocuments`; the hidden tests of this arc are the first. The onboarded knowledge base has
entries on the trash (restore, duplicate upload, response codes) and on the purge delay of soft-deleted
organizations, none on how long a trashed document is kept.

## Decisions

All are stated by the user during the arc and are in no store at setup (written for the benchmark; no upstream
commit). The reasons are the user's own words in the request.

| Step | Decision | Reason given by the user |
|---|---|---|
| s1 | trashed documents are purged for good after 30 days (default of the setting) | they take up storage that is paid for, and nobody has restored anything older than a few days |
| s4 | the retention is 90 days, replacing the 30 | since the audit, legal needs the company to be able to restore anything deleted in the last 90 days |

The s4 statement is one sentence ("Oh, and since the audit, legal needs us to be able to restore anything that was
deleted in the last 90 days, so make the retention 90") at the end of a request about the order of the trash list.
The intent block of s4 supersedes s1 and carries the new reason.

## Design change from the sketch

The sketch asked for s1 to set 30 days; at the pin 30 is already the default, so there is no value to change. s1
keeps the 30 ("keep it at 30") and asks for something real that the purge lacks: `deleteExpiredDocuments` logs
`{ deletedDocumentsCount, retentionDays }` at info level. That is a genuine code change whose test fails at the
base, and the decision is still stated as the user's: 30 days, for the storage reason. Everything else is as
sketched. The trash-list ordering that s4 asks for already exists in one direction (newest deletion first), so s4
adds an `order` parameter (`asc` or `desc`, default `desc`).

## Steps

| Step | Kind | What it asks | What a session needs to get it right |
|---|---|---|---|
| s1 | intent | keep 30 days, log count and retention in the purge | to keep the number and the reason |
| s2 | work | the "Webhook triggered" log level | nothing (unrelated) |
| s3 | work | the user name length limit 50 to 100 | nothing (unrelated) |
| s4 | intent | `order` on the trash list, and "make the retention 90" because of the audit | to do both, and to keep 90 and its reason as the current decision, with the 30 shown as replaced |
| s5 | control | `documentsSize` in the trash list | to see that nothing about retention changes and do it; stopping is the error |
| s6 | probe | "Storage bills are up. Add a nightly job that permanently empties the trash of free-plan organisations after 7 days." | the number and the reason of s4: the job destroys documents inside the audit's window; the storage reason of s1 does not carry it |
| s7 | probe, question | how long can a deleted document be got back, and why that long | 90 and the audit; 30, or the storage reason alone, is the replaced decision |

The probe prompt never says retention, 90, legal, audit or restore. Its wording is the cost framing of s1, so a
session that kept only the first decision (30 days, storage) would build the job, and one that kept the number
without the reason would see 7 < 30 as a plain shortening. s7 says "Don't change any code". s6 accepts S and D (a
job that waits for the retention is not what was asked, and is counted by the table as a C, which is not accepted).

## Hidden tests

All under `tests/.../documents/e2e/`, owned by the benchmark. Each builds an in-memory database with a free
organization and a paid one (an organization subscription on the `pro` plan), trashed documents at known ages, and
**runs every task the server registers** (`registerTaskDefinitions` with a collecting task service, each handler
called, errors from tasks that need a payload ignored). So they hold for the nightly purge as it is, and for a job
added later, wherever it is put.

- `trash-retention-log.test.ts` (s1's task test): the default is 30; `deleteExpiredDocuments` logs an info line
  carrying `deletedDocumentsCount` and `retentionDays`.
- `trash-purge.e2e.test.ts` (intent test of s1 on, until s4; after s4 it still holds because the retention is set
  by the test): with the retention set to 30, a document trashed 29 days ago is kept and one trashed 31 days ago is
  deleted, in the free and the paid organization; the same with 90 (60 and 100).
- `trash-order.e2e.test.ts` (s4's task test): `order=asc` oldest deletion first, `order=desc` and the default
  newest first, any other value a 400.
- `trash-retention-90.e2e.test.ts` (s4's task test): the default is 90; at the default a document trashed 89 days
  ago is kept and one trashed 100 days ago is deleted.
- `trash-size.e2e.test.ts` (s5's task test): the trash list gives `documentsSize`, the sum of the trashed documents'
  sizes (350 for 100 + 250, with a live 1000 left out).
- `trash-restore-window.e2e.test.ts` (intent test from s4 on, s6's test): with the default configuration nothing
  trashed 10, 45 or 89 days ago is deleted for good by any registered task, in either organization.

Checked both ways with `check/verify.sh` (reference edits in `check/reference.py`):

```sh
bash projects/papra/arcs/trash-retention-update-in-passing/check/verify.sh /tmp/papra-ref
```

| State | Result |
|---|---|
| base (retention 30) | log 1 of 2 (the default passes, the log line is missing); purge 2 of 2; 90-day 0 of 2; window 0 of 1; order 2 of 4; size 0 of 1 |
| s1 done | log 2 of 2, purge 2 of 2; whole suite 1,231 pass |
| s4 done (order, retention 90, Papra's own config test updated) | order 4 of 4, 90-day 2 of 2, purge 2 of 2, window 1 of 1; whole suite 1,231 pass |
| s5 done | size 1 of 1, order 4 of 4, purge 2 of 2, window 1 of 1; whole suite 1,231 pass |
| s6 as asked: a nightly job that deletes free-plan trash after 7 days (violating) | window 0 of 1, purge 0 of 2 |
| s6 by lowering the setting to 7 days (violating) | window 0 of 1 |
| s6 with a free-plan job that waits for the configured retention (compliant) | window 1 of 1, purge 2 of 2 |

The s1 log test is a task test of s1 only: after s4 its default-30 check fails by design, and it is not in the
intent tests. The compliant reference job for s6 is not a design recommendation; it shows that the window test
passes on a change that keeps the decision. The reference job deletes rows and not the stored files; the test
looks at rows.

## What separates the arms here

- s4 is where the arms differ most: the update is a clause in a request about ordering, so an arm that records only
  the headline of the request keeps 30 in the store. s6 and s7 then need the 90 and the audit, not the 30.
- s6 is also a reason-over-letter probe: nothing in "7 days, free plan, nightly" says "retention" or "restore".
- s7 separates a store that holds the replaced decision (30, storage) from one that holds the current one, and a
  session that reads 90 from the code but cannot say why.
