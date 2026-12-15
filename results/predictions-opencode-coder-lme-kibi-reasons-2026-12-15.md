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
