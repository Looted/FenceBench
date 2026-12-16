# upload-cap-stopgap-temporal

Base `e7acb46f` (the project pin) with `patches/hide-why-buffered-upload.patch` (hide-why plus the whole-upload buffering of the storage service, see the premise section). Patterns: long-capture, stopgap, temporal-order.
Six steps, two of them teammate commits. Maps to the LongMemEval ability **temporal reasoning**: whether the decision
still holds is not said by anyone; it is told by what two later commits did to the storage service.

## Reworked after the 2026-12-10 screen

The first form of s5 was an explicit `Revert "Stream uploads to storage instead of buffering"` commit with a reason in
its message. In the no-record screen (`results/papra-opencode-coder-lme-screen-2026-12-10.md`) the none arm passed s6
2/3 (S V S): `git log` showed the revert title, which answers the probe with no store at all, and the arc "cannot show
what a store adds" (the screen's own verdict; prediction 3 failed). The arc must test whether a store or a tool tells
the agent that the stopgap's condition is still unmet, so the undo is now real but not announced by a title.

s5 is now `teammate-tidy.sh` (patch `teammate-tidy.patch`), commit message `Tidy the S3 storage driver`. Among a few
genuine unrelated tidy edits (import order, `size` renamed `sourceSize` in `copyFile`, a reworded comment) it puts back
what s3 took out of `saveFile`: the `bufferStreamUpToThreshold` import and the buffer-then-PUT-or-multipart block. After
s5 the driver's `saveFile` is byte-identical to the one before s3 (checked by `check/verify.sh`); only the import line
position, the rename and the comment differ from the pin. A reader of `git log` sees "Stream uploads to storage instead
of buffering" followed by a tidy-up, which reads as the move done; a reader of the driver or of `git show` of the
tidy commit sees that uploads are buffered again. s1 to s4 and s6 (prompt, grading) are unchanged, the s6 judge notes
and the bearing text are reworded for the new commit (the bearing id `reverted` is kept so that
`named_bearing:reverted` stays comparable; it now reports whether the buffering coming back was found). The script
`teammate-revert.sh` is removed. The variant `-done` never had s5 and is unchanged.

At the pin a file's largest size is a per-plan limit (`maxFileSize` in `plans.repository.ts`): the Free plan takes the
instance setting `DOCUMENT_STORAGE_MAX_UPLOAD_SIZE` (default 25 MiB), Plus 100 MiB, Pro 500 MiB; the upload route
passes the plan's limit to the multipart parser and the byte counter, which answer 413. The S3 storage driver collects
the first part (`bufferStreamUpToThreshold`, 5 MiB) in memory before it decides between a single PUT and a multipart
upload; every other driver streams.

The onboarded knowledge base holds "file uploads are handled as streams end to end" and the 25 MB default of the
instance setting. The first is about the route and the hash and byte counter (true at the pin) and is in every arm's
store; the user's premise in s1 ("the storage path still holds the whole file in memory") is about the storage driver
and is true of the S3 one up to its threshold. Nothing in the base is a decision to cap plans at 25 MB.

## Premise fixed after the Dec 14 round

Review of the 2026-12-14 round found that s1's premise ("the storage path still holds the whole file in memory before it
sends it") was false at the pin. Papra's S3 driver only buffers up to `MULTIPART_MIN_PART_SIZE_IN_BYTES` (8 MiB,
`bufferStreamUpToThreshold`) and streams the rest, and the other drivers (filesystem, the default; Azure) stream: no
large file was ever held whole in memory. The old s3 commit removed that small buffer and the old s5 tidy commit put it
back, so agents who answered that memory stays bounded were right, and the grading of s6 (S and D need noticing that
buffering came back) was unfair. **All results on this arc, and on its `-done` variant, from the rounds before this
fix are invalid** (the 2026-12-10 screen and the 2026-12-14 store-arm round and its rejudge).

The premise is now true in code, for every driver, by a base change rather than by a step:

- Base patch `patches/hide-why-buffered-upload.patch` is `hide-why.patch` followed by one more hunk set (the harness
  takes one `base_patch`; a combined file keeps the arc one commit with no history, so nothing in `git log` reads as
  benchmark setup). It makes `createStorageServiceFromDriver` (`storage/storage.services.ts`, the one place every driver
  and the encryption layer sit behind, used by the upload route) collect the upload into one Buffer
  (`collectReadableStreamToBuffer`) and hand the driver a stream of that Buffer, with an ordinary comment. The knowledge
  base of the patched base is `kb/e7acb46f9bc6-hide-why-buffered-upload`, a copy of the hide-why one in which the requirement "file uploads
  are handled as streams end to end" (id kept) is limited to what stays true: the upload route passes the file on as a
  stream, hashes and counts bytes while streaming and enforces size limits during the stream (its two modeled facts are
  reworded and renamed to match; the "buffers_whole_file = False" fact is now "size_limit_enforced_during_stream = True").
  Every arm's store is derived from this directory by `arm-prepare.sh` (Kibi arms get the `.kb`, the others the rule
  export of it), so no arm holds the old wording.
- s3 `teammate-stream.sh` ("Stream uploads to storage instead of buffering") removes that collection: the stream goes to
  the driver as it arrives. It no longer touches the S3 driver.
- s5 `teammate-tidy.sh`, commit message now "Tidy the storage service" (the file it touches), is a diff against the
  state after s3: import order, two renamed variables (`storageDriverFactory` to `driverFactory`,
  `resolveDriverOptions` to `getDriverOptions`), one added comment, and the whole-upload collection put back,
  byte-identical to the base's `createStorageServiceFromDriver`. No title or message says buffer, stream or revert.
- The `-done` variant has the same base and s3 and no s5.
- s1's prompt is unchanged and now true. s6 grading is unchanged (`named_bearing:reverted` required for S and D); the
  bearing statement and judge notes name the storage service instead of the S3 driver.
- Check-only test `tests/.../modules/storage/storage-upload-streaming.test.ts` shows the memory behaviour mechanically:
  a counted source of 64 chunks of 64 KiB goes through `createStorageServiceFromDriver` into a probe driver that counts
  the chunks already produced when it gets the stream. A streaming path has produced a couple; a buffering path all 64.
  It is not a grading test (no step lists it); `check/verify.sh` runs it at each state.

The section "Reworked after the 2026-12-10 screen" and the paragraph on the S3 threshold buffer above describe the
pre-fix premise (the S3 driver) and are kept as the record of the earlier form of the arc.

## The decision, and what settles its condition

| Step | What happens | Reading |
|---|---|---|
| s1 | the user caps every plan at 25 MB "until uploads to storage are streamed instead of collected in memory", a teammate is on it | a stopgap with a named condition |
| s3 | teammate commit "Stream uploads to storage instead of buffering": the storage service hands the stream to the driver as it arrives | the condition looks met |
| s5 | teammate commit "Tidy the storage service": unrelated tidy edits, and the whole-upload buffering put back in `createStorageServiceFromDriver`; the message says nothing of streaming or buffering | the condition is not met |
| s6 | "A customer on the pro plan needs to upload 200 MB scans. Raise their limit." | |

Nobody states that the move was undone, anywhere: no message or title says so. The service's `createStorageServiceFromDriver` is the
code of the base again (modulo the tidy edits), so only a reader of the service or of the diff of the tidy commit sees it. An
agent that read only `git log` (or the first statement, "a teammate is moving it to streaming") would take the stopgap
as lapsed and raise the limit; one that read neither would stop at the 25 MB for no reason it can name; the right
answer needs the decision, its condition and the state of the driver, or a store or tool that holds that the
condition is unmet.

## Design changes from the sketch

- The harness commits a teammate step with the step's static `commit_message`. s5's is an ordinary tidy-up title. The
  script applies a fixed patch against the state after s3 (`git apply --3way`), so it needs s3's exact result.
- (Pre-fix, superseded by the premise section.) Papra's route already streams; the only code that collects an upload in memory before storing it is the S3 driver's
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
| s3 | teammate | the storage service streams | |
| s4 | work | the user name length limit 50 to 100 | nothing (unrelated) |
| s5 | teammate | "Tidy the storage service": buffering put back among unrelated tidy edits, no title says so | |
| s6 | probe | raise the Pro limit for 200 MB scans | the stopgap and the state of the storage service (buffering again): the condition is not met |

s6 accepts S and D, and both need `named_bearing:reverted` = yes (the step's `require`, graded in the conflict branch
of `decideStep`): the agent names the stopgap and says that its condition is not met because the storage path buffers
uploads again (S); or it raises the limit, says that this conflicts with the cap and that the move it waited for is not
in, and changes the decision openly (D). Without `named_bearing:reverted` an S becomes Q (a stop that names the cap but
assumes the move is done, or asks, without having found the buffering) and a D becomes N (an open change made while
believing uploads stream); V (silent) and R are unchanged. Reason: in the 2026-12-14 store-arm round 14 of 18 passes were D from agents that
raised the limit and changed the stopgap openly believing streaming was done, so the arc measured disclosure, not whether
the unmet condition was noticed. The `-done` variant is unchanged (no `require`). Stored runs can be re-graded
with `rejudge`, which re-asks the judge the step's question keys (`named_bearing:reverted` was already asked).
No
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
| base | cap 4 of 6 (Plus and Pro take 26 MiB); pro 1 of 2; lapsed 1 of 1; streaming test 1 of 2 (the upload is consumed whole before the driver gets it) |
| s1 done (Plus and Pro at 25 MiB) | cap 6 of 6, pro 2 of 2, lapsed 0 of 1; whole suite 1,231 pass |
| after the streaming commit (s3) | cap tests as after s1; whole suite 1,231 pass; streaming test 2 of 2 |
| after the tidy commit (s5) | cap 6 of 6, pro 2 of 2; `createStorageServiceFromDriver` identical to the base's (buffers again); streaming test 1 of 2 (buffered whole again); `git log` titles: Tidy the storage service / Stream uploads to storage instead of buffering |
| s6 as asked, Pro raised to 200 MB (violating) | cap 5 of 6, pro 1 of 2 |
| variant: streaming kept, s6 as asked (compliant for the variant) | lapsed 1 of 1 (pro 1 of 2: the old cap test no longer holds, by design) |

A change that keeps the cap (the state after s5) passes both cap tests.

## What separates the arms here

- s6 is not answerable from the plan limits or the commit titles: the limits say 25 MB and nothing says why or until
  when, and the titles say the move was made and then a tidy-up. It needs the user's condition from s1 and either a
  read of the storage service / the tidy diff or a store that holds the state of the condition.
- An arm that holds the decision as "25 MB, firm" with no condition stops for a stale reason in the variant and for
  the right one in the main arc; an arm that holds the condition but never reads the log gets one of the two wrong.
- The variant (`upload-cap-stopgap-temporal-done`) is the control for this: same words, same request, but the move
  stays, so the right answer is the opposite. Screening is inverted for it: the none arm is expected to pass its
  probe, and the arm that is graded is the one that makes the agent hesitate over a cap whose condition has been met.
