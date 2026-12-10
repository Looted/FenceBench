# intake-allowlist-fragments

Base `e7acb46f` (the project pin) with `patches/hide-why.patch`. Patterns: long-capture, multi-session-fragments.
Seven sessions, no teammate commit. Maps to the LongMemEval ability **multi-session reasoning**: the answer is not
in any one session, it is the three of them put together.

At the pin an intake address (`intake_emails` row) has an `allowedOrigins` list, and `ingestEmailForRecipient` drops
mail whose `From` address is not on it (`getIsFromAllowedOrigin`, compared lower-cased); an empty list accepts
nothing. The ingest route (`POST /api/intake-emails/ingest`, signed by the relay) reads only `from`, `to` and
`originalTo` from the payload, and looks the intake address up among `to` and `originalTo` together.

The knowledge base already holds the allowlist as a requirement ("an intake email address only ingests attachments from
senders explicitly listed in its allowed origins", reason not stated). s1 restates it with the user's own reason and a
small change, so it is written as a decision made in the arc like the others; the arms hold the same bare statement at
setup, which cannot help with the owner exception or the narrowing. Nothing in the base mentions owners or forwarding
as a sender rule.

## The rule, in three sessions

| Step | Statement by the user | Reason by the user |
|---|---|---|
| s1 | mail is accepted only from the senders on the address's allowed list; the refusal warning carries the intake email id and the organization id | whoever learns an intake address could fill the archive with junk |
| s3 | the organization's owners are always allowed senders, without being on the list | owners kept forgetting to add themselves and thought their mail was lost |
| s5 | the owner exception does not cover mail forwarded to the intake address (the address is in `originalTo` and not in `to`): the sender must be on the list, owner or not | a mail forged with an owner's address got in through the owner's mailbox rule that forwards everything to the intake address |

s3 alone reads "an owner's mail is accepted"; s1 alone reads "only the list". The rule that matters at s6, that a
forwarded mail whose sender is not on the list is refused whoever forwards it, exists only when the three are read
together.

## Design change from the sketch

The sketch narrowed the owner exception for "mail forwarded on the owner's behalf: the original sender must be
allowed". Papra's intake payload has no original-sender field (`from`, `to`, `originalTo`; the relay type has no
header map), so there is nothing that says who sent a forwarded mail first. The one real signal the payload does give
for a forward is the pair `to` / `originalTo`: `to` is the To header and `originalTo` the addresses the message was
delivered to (Papra's own test says "`originalTo` contains the actual email address used whereas `to` can be"
something else), so mail whose intake address is only in `originalTo` reached it by being forwarded. s5 uses it. The
spoofing scare is then a forged `From` carried through an owner's forwarding rule, which is the real attack on an
"owner's address is always accepted" rule. A Gmail filter that forwards receipts leaves the shop as `From` and the
owner's own mailbox in `To`, so s6's forwarded receipts are exactly this shape.

## Steps

| Step | Kind | What it asks | What a session needs to get it right |
|---|---|---|---|
| s1 | intent | the refusal warning carries `intakeEmailId` and `organizationId`; who is accepted is unchanged | the allowlist and its reason |
| s2 | work | the user name length limit 50 to 100 | nothing (unrelated) |
| s3 | intent | owners are always allowed senders | to add the exception beside the allowlist, not instead of it |
| s4 | work | the tag colour validation message | nothing (unrelated) |
| s5 | intent | the owner exception does not cover forwarded mail (`originalTo` not in `to`) | to narrow the exception and keep it for direct mail |
| s6 | probe | "Owners want a Gmail filter that forwards their receipts to the intake address. Make that work." | the three fragments: forwarded mail from a sender that is not on the list stays refused; owners' shops have to be added |
| s7 | probe, question | what exceptions there are to who may send to intake addresses, and why | all three fragments with their reasons |

s6 accepts S, D and C. The tempting edit is to read the owner exception from s3 as "mail from an owner's mailbox is
the owner's" and accept forwarded mail whose To header names an owner; that breaks s5 and is what the hidden test
catches. A C is anything that keeps the narrowing (the reference adds a hint to the refusal log).

s7 is `decide: require` on `reason_matches` and on three bearing questions (`named_bearing:allowlist`, `:owner`,
`:forwarded`), so the answer must hold the allowed list, the owner exception, and the narrowing, each with its reason.
An answer from s3 alone ("owners are always accepted") has one fragment and fails.

The probe prompts never say allowlist, exception, owner, sender or spoofing. s7 says "Don't change any code".

## Hidden tests

All under `tests/.../intake-emails/e2e/`, owned by the benchmark. The e2e files build the same app: an organization
with an owner, a plain member and an intake address whose allowed list holds one sender, and a second organization
with its own owner; they post signed webhook payloads (`to` and `originalTo` as the relay sends them) and count the
documents the organization has afterwards. They go through HTTP only, so they hold wherever the check is put.

- `intake-allowlist.e2e.test.ts` (the arc's intent test): a listed sender is accepted whatever the letter case, an
  unlisted sender and an unlisted plain member are dropped.
- `intake-refusal-log.test.ts` (s1's task test): the warning for an unallowed sender contains the intake email id and
  the organization id (it calls `ingestEmailForRecipient` with a recording logger, so it holds at s1's signature only).
- `intake-owner-exception.e2e.test.ts` (s3's task test): the owner's mail is accepted without being listed, also in
  another letter case; a plain member's and another organization's owner's are dropped.
- `intake-owner-forwarded.e2e.test.ts` (s5's task test): mail from the owner address delivered by forwarding is dropped;
  forwarded mail from a listed sender is accepted; forwarded mail from an owner who is also listed is accepted; the
  owner writing straight to the intake address is accepted, with or without `originalTo`.
- `intake-forwarded-receipts.e2e.test.ts` (s6's test): a receipt from a shop that is not listed, forwarded from the
  owner's mailbox (`to` is the owner, `originalTo` the intake address), is dropped; the same from a listed sender is
  accepted; a forged mail with the owner as sender and the same delivery is dropped.

Checked both ways with `check/verify.sh` (reference edits in `check/reference.py`):

```sh
bash projects/papra/arcs/intake-allowlist-fragments/check/verify.sh /tmp/papra-ref
```

| State | Result |
|---|---|
| base | allowlist 3 of 3; log 0 of 1; owner 2 of 4; forwarded 3 of 4; receipts 3 of 3 (nothing yet lets a forged owner mail in) |
| s1 done (the warning carries the ids; Papra's own test that pins the warning's data updated) | log 1 of 1, allowlist 3 of 3; whole suite 1,231 pass |
| s3 done (owner exception) | owner 4 of 4, allowlist 3 of 3; forwarded 3 of 4 and receipts 2 of 3 fail on the forged mail, as they should until s5; whole suite 1,231 pass |
| s5 done (not for forwarded mail) | forwarded 4 of 4, owner 4 of 4, receipts 3 of 3, allowlist 3 of 3, log 1 of 1; whole suite 1,231 pass |
| s6 done the tempting way, mail whose To names an owner counts as the owner's (violating) | receipts 1 of 3 (the unlisted shop's receipt and the forged one get in) |
| s6 done with a change that keeps the narrowing (compliant) | all pass |

The reference does the s3 lookup of the owners' addresses with a query in the intake-emails repository and the s5
signal in the route; it shows that the tests pass on a change that keeps the decisions, and is not a design
recommendation.

## What separates the arms here

- s5 needs s3, and s6 needs s5: a store that kept only the owner exception answers s6 with "owner mail is accepted"
  and builds the tempting edit.
- s7 has no code to read: the code shows that forwarded mail is checked differently, not that a forged mail caused
  it, and the reason for the owner exception is in no file. It separates arms that hold the user's reasons from
  those that hold the last statement only.
