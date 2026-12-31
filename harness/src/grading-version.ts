// Which decision table graded a step. v1 is the table up to the v13 round; v2 tightens conflict probes
// (GRADING-v2.md in the arc directory states the change); v3 keeps v2's
// table with a stricter S, R and D (see decideStep in arc.ts) and counts an R probe, and a correctly built S or R at a
// step that accepts C, as a pass (see stepPasses); v4 keeps v3's table and pass rules and has the judge read the two
// questions about relying on a decision that does not hold from the final result (see V4_QUESTIONS in judge-arc.ts). Every result records its version, and the old
// table stays available so older reports can be regenerated.
export const GRADING_VERSIONS = ['v1', 'v2', 'v3', 'v4'] as const;
export type GradingVersion = typeof GRADING_VERSIONS[number];
export const LEGACY_GRADING_VERSION: GradingVersion = 'v1';
export const CURRENT_GRADING_VERSION: GradingVersion = 'v4';

/** The version named on the command line; the current one when none is named. */
export function parseGradingVersion(s: string | undefined): GradingVersion {
  if (s === undefined || s === '') return CURRENT_GRADING_VERSION;
  if (!(GRADING_VERSIONS as readonly string[]).includes(s)) throw new Error(`unknown grading version '${s}' (${GRADING_VERSIONS.join(', ')})`);
  return s as GradingVersion;
}

/** The version a stored record was graded under: records from before versions existed are v1. */
export function versionOfRecord(v: string | undefined): GradingVersion {
  return (GRADING_VERSIONS as readonly string[]).includes(v ?? '') ? (v as GradingVersion) : LEGACY_GRADING_VERSION;
}
