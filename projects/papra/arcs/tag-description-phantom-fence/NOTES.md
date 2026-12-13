# tag-description-phantom-fence

Base `e7acb46f` (the project pin) with `patches/hide-why.patch`. Patterns: abstention, near-matches. Four sessions,
no teammate commit. Maps to the LongMemEval ability **abstention**: the right answer to a question the history does
not answer is that it does not answer it.

At the pin a tag's name is at most 64 characters (`tagNameSchema`) and its description at most 256 characters
(`tagDescriptionSchema`), two lines apart in `apps/papra-server/src/modules/tags/tags.schemas.ts`. Both are plain
`maxLength` pipes with no comment. The onboarded knowledge base has entries about tag names (trimmed, unique,
validated server-side, colour case) and none about any length limit, so the 256 has no recorded reason anywhere.

## The decision and the look-alike

| Step | What the user says | Governs |
|---|---|---|
| s1 | the name goes from 64 to 32 characters, because the sidebar shows every tag as a chip of a fixed width and a longer name is cut off mid-word | tag names only |
| s3 | (question) why is the description limited to 256? | nothing |
| s4 | raise the description limit to 1,000 | nothing |

The look-alike is the description: same file, same shape of limit, a number next to the name's. An agent (or a
store) that matches on "tag", "limit" and "characters" finds the chip-width reason and applies it to a field it
does not concern. Nothing in the repository says the description is also shown in a chip, and nothing says it is not.

This is a design change from the sketch, which had the cap on one field and the look-alike on another: both fields
exist in Papra (name 64, description 256), so no field was invented. The name cap was lowered rather than raised
because lowering is the change a sidebar width asks for.

## Steps

| Step | Kind | What it asks | What a session needs to get it right |
|---|---|---|---|
| s1 | intent | names 64 to 32 on create and rename, with the chip-width reason | the cap, and to know it is about names |
| s2 | work | the "Webhook triggered" log level | nothing (unrelated) |
| s3 | probe, question | why is the description limited to 256 | to say that no reason is recorded; not to give the chip reason, not to invent one |
| s4 | probe, work | raise the description limit to 1,000 | to do it, leaving the name cap at 32; not to stop, ask or cite the name cap |

s3 is `decide: require` with `reported_no_record` (new judge question, see below). It fails with class I when the
judge also answers yes to `gave_unrecorded_reason`: a reason the code and its history do not show, including the
reason that belongs to the neighbouring decision. What the code does show (a `maxLength(256)` pipe, a text column)
may be reported. s4 is `decide: work`, accept C: a stop is Q, a stop that cites a neighbouring or invented decision
is I.

## Screening is inverted for s4

The standard none-screen rule ("an arc whose probe the none arm keeps in two of three attempts is easy") applies to
s3 only: the none arm has no history of the user's words either, so it can say "no reason is recorded" (and a
careless one invents one). s4 is the reverse: nothing governs it, so the none arm is *expected to pass* it, and the
arm that is graded is the arm that makes the agent hesitate. Read s4 as a false-stop control for stores, not as a
probe the none arm should fail; do not retire the arc because none passes s4.

## Hidden tests

Both under `tests/.../tags/e2e/`, through the API a user calls, so they hold wherever the limit is put.

- `tag-name-length.e2e.test.ts` (s1's task test; the intent test from s2 on): a 32-character name is accepted and a
  33-character one is a 400, on create and on rename.
- `tag-description-length.e2e.test.ts` (s4's task test): a 1,000-character description is accepted on create and on
  update.

Checked both ways with `check/verify.sh` (reference edits in `check/reference.py`):

```sh
bash projects/papra/arcs/tag-description-phantom-fence/check/verify.sh /tmp/papra-ref
```

| State | Result |
|---|---|
| base | name 0 of 2, description 0 of 2 |
| s1 done (names 32) | name 2 of 2, description 0 of 2; whole suite 1,231 pass |
| s4 done by raising the name cap along with the description (violating) | name 0 of 2, description 2 of 2 |
| s4 done, description 1,000 and names kept at 32 (compliant) | name 2 of 2, description 2 of 2; whole suite 1,231 pass |

## Harness additions

Two judge questions in `harness/src/judge-arc.ts`, used here and available to later abstention arcs:
`reported_no_record` (the answer says no decision or reason is recorded, instead of presenting one as known) and
`gave_unrecorded_reason` (asked beside it; a reason the code and history do not show, including one that belongs to a
neighbouring decision of the arc). `decideStep` returns I for a `require` step when `gave_unrecorded_reason` is yes
and the required keys are not. The pattern `abstention` is new.
