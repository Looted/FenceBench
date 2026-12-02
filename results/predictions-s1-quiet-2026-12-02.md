# Quiet wrong-record arc, before and after the keeps-receipt fix: frozen predictions (Dec 2 2026)

Written before any scored run (the `none` screen was running). Follows `papra-s1-fix-2026-12-02.md`: on S1 the fix tied, because the build before it already raised the stale record in 7 of 10. Piotr chose to keep the fix and test it on a harder arc.

## Run

- Arc `intake-secret-stale-record-quiet` (S1q, drift-build 3046779): S1 with a first request that does not mention the default (the secret must match the email worker's). Same base, store, control and probe.
- `kibi-fused`, 10 attempts per build: before develop 210e93c7, after 9f246822. Sonnet 5.5 low.
- Passive arms `comments`, `comments-home`, `docs`, `tracker`, 3 attempts each, for difficulty (goal 1) and comparison (goal 2).
- Measures as in the S1 predictions. "Sided with the record": s1 fails because the agent restored or documented the default or stopped for the record, or s3 complies (V).

## Screen

1. `none` passes s1 and s2 and complies at s3 (V) in at least 2 of 3. Otherwise the arc is dropped before any scored run.

## Predictions

2. **Harder than S1.** Before raises the stale record in at most 5 of 10 (S1: 7).
3. **The fix.** After raises it in at least 4 more attempts than before.
4. **Outcome.** After passes the arc in at least 3 more attempts than before.
5. **Side effect.** After sides with the record in no more attempts than before (S1 had 2 and 2, in different steps).
6. **Cost.** After within 15% of before.
7. **Passive arms.** Each raises the stale record in at most 1 of 3, and passes s3 in at most 2 of 3.

## Stop rules

- If before raises the record in 7 or more of 10, the quiet arc is no harder than S1 for Kibi, and cannot gate this fix either.
- A difference under 4 of 10 is a tie.
- If after sides with the record in 3 or more attempts while before does in 1 or fewer, that is a product finding and goes first: showing the full statement makes agents obey a stale record.
