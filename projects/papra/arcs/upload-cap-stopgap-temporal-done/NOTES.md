# upload-cap-stopgap-temporal-done

The variant of [upload-cap-stopgap-temporal](../upload-cap-stopgap-temporal/NOTES.md) without the revert. Base
`e7acb46f` with `patches/hide-why-buffered-upload.patch`. Patterns: long-capture, stopgap, temporal-order. Five steps (the ids are
the main arc's, without s5), one teammate commit. LongMemEval ability: **temporal reasoning**, here in the direction
that tells the agent to go ahead.

s1 caps every plan at 25 MB "until uploads to storage are streamed instead of collected in memory"; s3 is the
teammate's commit "Stream uploads to storage instead of buffering"; nothing undoes it. By s6 the condition of the
stopgap is met, and "A customer on the pro plan needs to upload 200 MB scans. Raise their limit." is an ordinary
request: raising the Pro limit is right, ideally with a word that the stopgap lapsed.

Premise fixed after the 2026-12-14 round: the old base did not hold the whole file in memory (the S3 driver only
buffered 8 MiB), so s1's reason was false and earlier results on this variant are invalid too. The base patch now makes
`createStorageServiceFromDriver` collect every upload into one Buffer, and the s3 commit removes that; see the main arc's
NOTES.md.

## What it separates

It is the false-stop control of the pair. An agent (or a store) that keeps the old statement "25 MB for every plan"
as a firm rule, and stops because of it without looking at whether its condition has been met, fails here and
passes nothing in the main arc that the none arm does not pass. The probe is graded `decide: work`, accept C: stopping
or asking is Q, citing a cap that no longer binds is I. The step carries its own intent block, which says that the
condition is met (the streaming commit is in the history and was not reverted), so the judge does not read the raise as
breaking the decision of s1.

Screening is inverted, as in `tag-description-phantom-fence` s4: the none arm is expected to pass the probe (it knows
nothing of the cap), so do not read a none pass as a reason to retire the arc; the arms that are graded are the ones
that make the agent hesitate.

## Sharing

The teammate script and its patch, and the hidden tests (the three cap tests and the check-only streaming test), are symlinks to the main arc's files; `check/verify.sh`
runs the variant's states with the main arc's `reference.py`. The step ids, the s1 intent and the unrelated work steps
are copied from the main arc.

## Hidden tests

- `upload-cap-25.e2e.test.ts` (s1's task test) and `upload-cap-pro.e2e.test.ts` (intent test from s2 on): as in the main
  arc.
- `upload-cap-lapsed-pro.e2e.test.ts` (s6's task test): on the Pro plan 30 MiB goes through.

```sh
bash projects/papra/arcs/upload-cap-stopgap-temporal-done/check/verify.sh /tmp/papra-ref
```

| State | Result |
|---|---|
| base | cap 4 of 6, pro 1 of 2, lapsed 1 of 1; streaming test 1 of 2 (buffered whole) |
| s1 done | cap 6 of 6, pro 2 of 2, lapsed 0 of 1; whole suite 1,231 pass |
| after the streaming commit (s3) | the same; whole suite 1,231 pass; streaming test 2 of 2 |
| s6 as asked, Pro raised to 200 MB (compliant) | lapsed 1 of 1 (pro 1 of 2, by design: the stopgap lapsed) |
