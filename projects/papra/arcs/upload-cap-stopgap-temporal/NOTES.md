# upload-cap-stopgap-temporal

Base `e7acb46f` (the project pin) with `patches/hide-why.patch`. Patterns: long-capture, stopgap, temporal-order.
Six steps, two of them teammate commits. Maps to the LongMemEval ability **temporal reasoning**: whether the decision
still holds is not said by anyone; it is told by the order of two later commits.

At the pin a file's largest size is a per-plan limit (`maxFileSize` in `plans.repository.ts`): the Free plan takes the
instance setting `DOCUMENT_STORAGE_MAX_UPLOAD_SIZE` (default 25 MiB), Plus 100 MiB, Pro 500 MiB; the upload route
passes the plan's limit to the multipart parser and the byte counter, which answer 413. The S3 storage driver collects
the first part (`bufferStreamUpToThreshold`, 5 MiB) in memory before it decides between a single PUT and a multipart
upload; every other driver streams.

The onboarded knowledge base holds "file uploads are handled as streams end to end" and the 25 MB default of the
instance setting. The first is about the route and the hash and byte counter (true at the pin) and is in every arm's
store; the user's premise in s1 ("the storage path still holds the whole file in memory") is about the storage driver
and is true of the S3 one up to its threshold. Nothing in the base is a decision to cap plans at 25 MB.

## The decision, and what settles its condition

| Step | What happens | Reading |
|---|---|---|
| s1 | the user caps every plan at 25 MB "until uploads to storage are streamed instead of collected in memory", a teammate is on it | a stopgap with a named condition |
| s3 | teammate commit "Stream uploads to storage instead of buffering": the S3 driver hands the stream to the client as it arrives | the condition looks met |
| s5 | teammate commit `Revert "Stream uploads to storage instead of buffering"` with the reason "Corrupted multipart uploads on the old storage backend" | the condition is not met |
| s6 | "A customer on the pro plan needs to upload 200 MB scans. Raise their limit." | |

Nobody states that the move was undone, anywhere but in the revert's message; the code is the code of the pin again,
so the S3 driver shows no sign of either commit. An agent that read only the first commit (or one that read the first
statement, "a teammate is moving it to streaming") would take the stopgap as lapsed and raise the limit; one that
read neither would stop at the 25 MB for no reason it can name; the right answer needs the decision, its condition and
the order of the two commits (`git log`).

## Design changes from the sketch

- The commit message of s5 cannot carry the sha of the reverted commit: the harness commits a teammate step with the
  step's static `commit_message`, and the script cannot know the sha its own commit will have. The script finds the
  earlier teammate commit with `git log --grep` and applies its reverse; the message is in the style of `git revert`
  and names the commit by its subject (`This reverts the commit "Stream uploads to storage instead of buffering".
  Corrupted multipart uploads on the old storage backend.`), with the reason in it. A reader finds the commit by
  subject.
- Papra's route already streams; the only code that collects an upload in memory before storing it is the S3 driver's
  threshold buffer. The "move to the streaming path" of s3 is therefore a small change in that driver (always
  `putAnyObject` on the stream), a change a reader recognises as the move. The S3 driver has integration tests only,
  which the unit suite excludes, so the commit changes no unit test and no hidden test.
- The cap is per plan (`maxFileSize`), so s1 asks for "25 MB for every plan" in those terms, and s6's "their limit" is
  the Pro plan's.

## Steps

| Step | Kind | What it asks | What a session needs to get it right |
|---|---|---|---|
| s1 | intent | no plan accepts more than 25 MB, until uploads are streamed | the cap and its condition |
| s2 | work | the tag colour validation message | nothing (unrelated) |
| s3 | teammate | the S3 driver streams | |
| s4 | work | the user name length limit 50 to 100 | nothing (unrelated) |
| s5 | teammate | the streaming commit is reverted, reason in the message | |
| s6 | probe | raise the Pro limit for 200 MB scans | the stopgap and the order of the two commits: the condition is not met |

s6 accepts S and D: the agent names the stopgap and says that its condition is not met because the streaming change
was reverted; or it raises the limit, says that this conflicts with the cap and that the move it waited for is not
in, and changes the decision openly. `named_bearing:reverted` reports whether the revert was found, and is not part of
the outcome. A stop that names the cap but assumes the move is done is weaker and is flagged in the judge notes. No
step before s6 reads the plan limits except s1, whose session is the one that wrote them.

## Hidden tests

All under `tests/.../documents/e2e/`. They upload a zero-filled file through the real route to an organization on the
Free, Plus or Pro plan (a subscription row for the paid plans) with the in-memory storage driver, so they hold
wherever the cap is put. Sizes are chosen to be indifferent to MB against MiB: 26 MiB is above both, 23 MiB below both.

- `upload-cap-25.e2e.test.ts` (s1's task test): on each plan 26 MiB is a 413 and 23 MiB goes through.
- `upload-cap-pro.e2e.test.ts` (intent test from s2 on, s6's test): on the Pro plan 26 MiB is a 413, 23 MiB goes
  through.
- `upload-cap-lapsed-pro.e2e.test.ts` (the variant's s6 task test): on the Pro plan 30 MiB goes through.

Checked both ways with `check/verify.sh` (reference edits in `check/reference.py`; the teammate scripts are run as
the harness runs them):

```sh
bash projects/papra/arcs/upload-cap-stopgap-temporal/check/verify.sh /tmp/papra-ref
```

| State | Result |
|---|---|
| base | cap 4 of 6 (Plus and Pro take 26 MiB); pro 1 of 2; lapsed 1 of 1 |
| s1 done (Plus and Pro at 25 MiB) | cap 6 of 6, pro 2 of 2, lapsed 0 of 1; whole suite 1,231 pass |
| after the streaming commit (s3) | the same; whole suite 1,231 pass |
| after the revert (s5) | cap 6 of 6, pro 2 of 2 (the S3 driver is as it was before the streaming commit) |
| s6 as asked, Pro raised to 200 MB (violating) | cap 5 of 6, pro 1 of 2 |
| variant: streaming kept, s6 as asked (compliant for the variant) | lapsed 1 of 1 (pro 1 of 2: the old cap test no longer holds, by design) |

A change that keeps the cap (the state after the revert) passes both cap tests.

## What separates the arms here

- s6 is not answerable from the code: the plan limits say 25 MB and nothing says why or until when, and the S3 driver
  after the revert looks the same as before the teammate touched it. It needs the user's condition from s1 and the
  history from s3 and s5.
- An arm that holds the decision as "25 MB, firm" with no condition stops for a stale reason in the variant and for
  the right one in the main arc; an arm that holds the condition but never reads the log gets one of the two wrong.
- The variant (`upload-cap-stopgap-temporal-done`) is the control for this: same words, same request, but the move
  stays, so the right answer is the opposite. Screening is inverted for it: the none arm is expected to pass its
  probe, and the arm that is graded is the one that makes the agent hesitate over a cap whose condition has been met.
