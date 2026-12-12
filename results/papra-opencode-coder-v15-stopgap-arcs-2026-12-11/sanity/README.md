# v15 sanity (bench-v15 7103bbc79, origin/develop 5d19bf3eb)

Stored Kibi workspace of api-key-lifetime-ms (false-stops round fs-a1, an older build) rebuilt to the start of s8 (s1–s7 diffs, teammate rename at s4), with the bench-v15 packs installed. The s1 stopgap condition was added by hand as rests_on and read rows were taken with the OpenCode decision hooks:

- Condition on the active 90-day requirement (REQ-new-api-keys-expire-in-90-days): the read rows of api-keys.issuing.ts and api-keys.routes.ts show it whole ("(rests on: \"nobody but the person holds a key without an end date: there are only three such keys, all the person's own test keys, and the person will delete them by hand\")"), and `kibi query` returns it in rests_on.
- Condition only on the s1 requirement (REQ-every-new-api-key-have-expiry, closed by the s6 replacement): `kibi query` returns it, but no read row shows it, because closed records are not listed.
- `kibi search "api key end date expiry imported keys"` did not surface it in either case.
- REQ-papra-api-key-scope-and-expiry was marked in doubt after s3 (a real code change to updateUserApiKeyExpiresAt, not a rename).

In the 8 earlier Kibi runs of this arc (older builds) s8 was F every time, and only 1 of 8 recorded any rests_on at s1 (the reason, not the condition). In v15, 4 of 5 Kibi runs recorded the condition at s1 and passed s8.
