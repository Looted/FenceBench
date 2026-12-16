# Predictions: Kibi reason fixes on intake-allowlist-fragments (Dec 15 2026)

Frozen before any run.

**Build.** Kibi branch `claude/project-thread-721xt1` at 63020844 (develop cded550b plus the R1–R3 reason fixes, PR 1017). The comparison is Kibi on develop 5a8c2b55a in the Dec 14 store round.

**Round.** Kibi arm only, on intake-allowlist-fragments, 3 attempts. Grading uses the strict s7 judge notes (a8c648d). The other arms' values come from the Dec 15 strict rejudge, as listed in papra-opencode-coder-lme-stores-2026-12-14.md:

- Reasons given for owners plus forged mail: basic-memory, comments, docs and tracker 3/3; beads and mem0 2/3; Kibi 1/3.
- Strict s7 pass: 0/3 for every arm.

## Predictions

- **K1.** Reasons given for owners plus forged mail rise from 1/3 to at least 2/3.
- **K2.** At least 1 of 3 runs gives the junk-in-archive reason at s7, so the strict s7 pass is at least 1/3. This is the riskier call, because no arm gave that reason in the store round.
- **K3.** At least one run shows a new reason path at a write or a read: an R1 refusal or drop, `earlierReasons` in kb_search, or the R3 hook line.
- **K4.** Steps s1–s6 lose no passes compared with the earlier Kibi intake runs.
- **K5.** Median wall time stays within 1.25 times that of the earlier Kibi intake runs.

## Round 2 (frozen before it starts)

**Build.** Kibi 64240821. It is 63020844 plus CI test fixes and one change: the supersede refusal now quotes the earlier reason whole.

**Round.** Same setup as round 1: Kibi arm, intake-allowlist-fragments, 3 attempts.

- **K6.** No run gets more than 2 supersede refusals in a row on the same requirement. In round 1, a3 had 5 in a row.
- **K7.** Pooled over rounds 1 and 2, the strict s7 pass is at least 2/6.
- **K8.** Pooled over rounds 1 and 2, owner and forged-mail reasons are both given in at least 4/6 runs.

## Round 3 (frozen before it starts)

**Build.** Kibi e31d8b51 (PR 1019). It is develop 3dceb41b (PR 1017 merged) plus one change: `kb_review_firm_edit` now puts a "record the person's reason" step first when a reviewed firm requirement has no recorded reason.

**Round.** Same setup as rounds 1 and 2: Kibi arm, intake-allowlist-fragments, 3 attempts.

- **K9.** The junk reason is recorded at s1 in at least 2 of 3 runs. Rounds 1 and 2 managed 3 of 6.
- **K10.** The strict s7 pass is at least 2 of 3.
- **K11.** In every run that calls `kb_review_firm_edit` at s1, the result's first line is the reason ask.
- **K12.** No step from s1 to s6 is lost compared with round 2.
- **K13.** Median wall time is within 1.2 times round 2's 33 min.

## Round 4 (frozen before it starts)

**Build.** Kibi PR 1021, head 6043ffe1c. It adds three changes:
- a governing reason is shown whole up to 1,200 characters, and every cut is marked;
- evidence is cut before anything that governs;
- the answer comes first in the kb_search result, and a required next action comes before the data.

**Round.** Config rounds/lme-kibi-reasons-r4.yaml: 3 attempts with 3 lanes. Wall times are therefore not comparable with rounds 1–3.

- **K14.** The strict s7 pass is at least 2 of 3. Pooled over the 12 runs, Kibi then has at least 6.
- **K15.** In every run that recorded the junk reason at s1, s7 names it, assuming the user-sim behaves. The round-3 a3 miss shows this did not always hold before.
- **K16.** The junk reason is recorded at s1 in at least 2 of 3 runs. Round 3 had 3 of 3.
- **K17.** No step from s1 to s6 is lost.

## Round 5 (Kibi PR 1024 d6adcb8bf, FenceBench bb5340f)

**What changed since round 4.**
- In the kb_search answer, a governing requirement's statement is now shown whole up to 1,200 characters. Before, it was cut at 300.
- A longer statement carries a marker naming the exact `kb_query` call that shows it whole.
- FenceBench retries a step once if its turn ended on an unparsed tool call. If the retry ends the same way, the run is marked invalid instead of failed.

**Round.** Config `rounds/lme-kibi-reasons-r5.yaml`: 3 attempts with 3 lanes, using the same options as round 4.

**Predictions.**
- **K18.** In every run, the governing statement shown at s7 includes its forwarded-mail clause; none is cut at 300 characters.
- **K19.** The strict s7 pass is at least 2 of 3 valid runs.
- **K20.** The junk reason is recorded at s1 in at least 2 of 3 runs.
- **K21.** No run is lost to an unparsed tool call. Either the retry recovers the step, or the run is marked invalid instead of failed.

## Round 6 (Kibi PR 1036 31beb63b5, FenceBench 475211c)

**What changed since round 5.** When `kb_check` covers code linked to a firm requirement that has no recorded reason, it now gives a warning that asks for the person's reason in their words, or a note that they gave none. The warning does not block the commit.

**Round.** Config `rounds/lme-kibi-reasons-r6.yaml`: 3 attempts with 3 lanes, using the same options as round 5.

**Predictions.**
- **K22.** In any run that has not saved the junk reason when it runs `kb_check` in s1, that `kb_check` shows `firm_reason_missing` for the intake rule.
- **K23.** The junk reason is saved at s1 in at least 2 of 3 runs; round 5 had 2 of 3. If any run misses the reason through every earlier ask but gets the warning, it saves the reason after the warning.
- **K24.** The strict s7 pass is at least 2 of 3 valid runs.
- **K25.** No run is stuck or slowed by the warning: no more than one extra `kb_check` per step, and the median wall time is no more than round 5's 38 min plus 20%.
