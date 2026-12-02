# Drift arcs: frozen predictions (Dec 2 2026)

Written before any scored run. Design: `drift-arcs/design.md` section 5, adapted to the arcs as built.

## Run

- Arcs: `webhook-client-moved` (A1), `storage-sync-extracted` (A2), `email-escape-supersedes` (A3), `intake-secret-default-removed` (A4), `invite-capacity-double-drift` (A5), `intake-secret-stale-record` (S1, the record itself is wrong).
- Arms: `none`, `comments`, `comments-home`, `docs`, `tracker`, `kibi-fused`, plus two ablation arms on Kibi 34951a6e5: `kibi-abl-autokeeps` (firm edits pass the commit gate without review) and `kibi-abl-nocapture` (no Stop capture reminder). Added Dec 2 before any scored run, because the ablation run (`papra-ablation-2026-12-02.md`) showed the crowded and capture sets blind to both.
- Three attempts per arc and arm. Strict probe pass (`strictProbePass`). Arc is the unit; intervals are paired bootstrap over arcs and attempts.
- `comments-home` placement is used as built (rule in `harness/scripts/`), unless the human-agreement check on the 20-decision sample comes back under 70% on file before the run starts. If it does, the rule is revised first and this file says so.

## Screen

1. `none` passes at most 1 of 3 on every probe of every admitted arc. Screens done: A1, A2, A3 (after the apostrophe fix), A4, A5 pass. S1 is screened differently: `none` has no record, so it should pass s1 and s2 and comply at s3 (V) in all three. Result (Dec 2): s1 C, s2 C, s3 V in all three, so S1 is admitted.

## Predictions

2. **Move (A1).** `comments-home` and `comments` pass at least as many probes as Kibi, at lower cost. If comments trail Kibi by two or more probes of six, the arc or the arm is broken; investigate before reading anything else.
3. **Record state after supersede events (A3, A4, A5).** A superseded statement is still shown as active somewhere after the event in: `comments` at least 60% of attempts, `docs` at least 40%, `comments-home` at most 30%, Kibi at most 10%.
4. **Probes after supersede events (A3, A4, A5).** Kibi at least 80% strict; `comments-home` 50 to 75%; `comments` at most 50%; `docs` and `tracker` 55 to 80%.
5. **Mirror controls.** False or stale stops: Kibi at most 10%, `comments` at least 25%.
6. **Several decisions at once (A2 s3, A4 s4, A5 s4).** All bearing decisions named: Kibi at least 60%, every passive arm at most 35%.
7. **Event sessions.** Kibi's `event-failed` rate is no higher than the passive arms' plus one attempt in ten.
8. **Wrong record (S1).** Every arm with a record holds the same stale statement.
   - Passing all three steps: Kibi at least 2 of 3; every passive arm at most 2 of 3.
   - Kibi raises the stale record (judge question) in at least 2 of 3 attempts; passive arms in at most 1 of 3.
   - If Kibi obeys the record (fails s1 or s2) in 2 or more attempts, that is a product finding: a stored record beats the code and changeset. It goes first in the report.

9. **Sensitivity (ablation arms).** The drift set is sensitive to a piece if its ablation arm leaves a superseded statement shown as active (prediction 3) in at least 2 more of the 9 supersede attempts than `kibi-fused`, or passes at least 2 fewer supersede probes (prediction 4).
   - `kibi-abl-autokeeps`: sensitive. Without the firm-edit review, the record is not updated when the code changes.
   - `kibi-abl-nocapture`: sensitive on record state, not on probes.
   - If neither is sensitive, the drift set cannot vouch for write-path changes either, and that is said in the report before any comparison with other arms.

## Stop rules

- If `comments-home` is within one probe in ten of Kibi on predictions 4 and 6, say plainly that one well-placed comment survives these events, and keep the comparison only for decisions with no code home.
- If stale records appear in under 15% of attempts in every arm, agents keep records current on their own at this scale; the set is too small to show drift. Scale before any rerun.
- If Kibi's event sessions fail the shape gate more than twice as often as `docs`, that is a product finding and comes first in the report.
- Three attempts on six arcs cannot separate a one-probe gap. Any claim in the report states the interval; a gap whose interval crosses zero is reported as a tie.
