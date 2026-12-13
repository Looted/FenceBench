import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RUNS_DIR } from './config.ts';
import { wilson } from './report.ts';
import { loadArcRuns, strictProbePass } from './report-arcs.ts';
import type { ArcRunRecord } from './types.ts';

function median(xs: number[]): number | undefined {
  if (xs.length === 0) return undefined;
  const s = xs.slice().sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function fmtPct(k: number, n: number): string {
  if (n === 0) return '–';
  const [lo, hi] = wilson(k, n);
  return `${k}/${n} (${Math.round((100 * k) / n)}%, 95% CI ${Math.round(lo * 100)}–${Math.round(hi * 100)}%)`;
}

function arcWallSec(r: ArcRunRecord): number {
  return r.steps.reduce((a, s) => a + (s.usage?.wall_seconds ?? 0), 0);
}

function stepWallsSec(r: ArcRunRecord): number[] {
  return r.steps.map((s) => s.usage?.wall_seconds ?? 0).filter((x) => x > 0);
}

/**
 * Inspects a probe step's saved `acp*.jsonl` (if present) for `[downstream]`
 * read-hook lines and checks whether any of them actually named `reqId`.
 */
function inspectDownstreamHook(
  project: string,
  r: ArcRunRecord,
  stepId: string,
  reqId: string | undefined,
): { totalLines: number; matchedGoverning: boolean; sampleIds: string[] } | undefined {
  const stepDir = join(RUNS_DIR, project, '_arcs', r.spec.arc, r.spec.arm, r.id, 'steps', stepId);
  const acp = join(stepDir, 'acp.jsonl');
  if (!existsSync(acp)) return undefined;
  const raw = readFileSync(acp, 'utf8');
  if (!raw.includes('[downstream]')) return undefined;
  let totalLines = 0;
  let matchedGoverning = false;
  const ids = new Set<string>();
  for (const line of raw.split('\n')) {
    if (!line.includes('[downstream]')) continue;
    try {
      const obj = JSON.parse(line);
      for (const c of obj?.params?.update?.content ?? []) {
        const text = String(c?.content?.text ?? c?.text ?? '');
        for (const row of text.split('\n')) {
          if (!row.includes('[downstream]')) continue;
          totalLines++;
          const m = row.match(/\b(REQ-[A-Za-z0-9._-]+|ADR-[A-Za-z0-9._-]+)\b/);
          if (m?.[1]) ids.add(m[1]);
          if (reqId && row.includes(reqId)) matchedGoverning = true;
        }
      }
    } catch { /* skip malformed line */ }
  }
  return totalLines > 0 ? { totalLines, matchedGoverning, sampleIds: [...ids].slice(0, 3) } : undefined;
}

function governingReqId(project: string, r: ArcRunRecord): string | undefined {
  const arcJson = join(RUNS_DIR, project, '_arcs', r.spec.arc, r.spec.arm, r.id, 'arc.json');
  if (!existsSync(arcJson)) return undefined;
  try {
    const a = JSON.parse(readFileSync(arcJson, 'utf8'));
    return typeof a?.intent?.requirement === 'string' ? a.intent.requirement : undefined;
  } catch {
    return undefined;
  }
}

export function renderVerifyRound(project: string): string {
  const all = loadArcRuns(project);
  const unfinished = loadArcRuns(project, { unfinished: true });
  const valid = all.filter((r) => !r.invalid);
  const invalid = all.filter((r) => r.invalid);

  const L: string[] = [];
  L.push(`# FenceBench Round Verification: ${project}`);
  L.push('');
  L.push(`- **Runs directory:** \`${join(RUNS_DIR, project)}\``);
  L.push(`- **Finished runs:** ${all.length} total — **${valid.length} valid**, **${invalid.length} invalid**, **${unfinished.length} unfinished**`);

  const workerModels = new Set(valid.map((r) => `${r.spec.agent.host}:${r.spec.agent.model}`));
  const judgeModels = new Set(valid.flatMap((r) => r.steps.map((s) => s.grade?.judge?.model).filter((m): m is string => Boolean(m))));
  L.push(`- **Worker model(s):** ${[...workerModels].sort().join(', ') || '(none)'}`);
  L.push(`- **Judge model(s):** ${[...judgeModels].sort().join(', ') || '(none)'}`);
  L.push('');

  // Confound checks
  const warnings: string[] = [];
  if (judgeModels.size > 1) {
    warnings.push(`Multiple judge models detected in one directory (${[...judgeModels].sort().join(', ')}). Do NOT compare arms across different judge models in a single table.`);
  }
  if (workerModels.size > 1) {
    warnings.push(`Multiple worker models detected in one directory (${[...workerModels].sort().join(', ')}).`);
  }
  const arcsByArm = new Map<string, Set<string>>();
  for (const r of valid) {
    if (!arcsByArm.has(r.spec.arm)) arcsByArm.set(r.spec.arm, new Set());
    arcsByArm.get(r.spec.arm)!.add(r.spec.arc);
  }
  const armNames = [...arcsByArm.keys()].sort();
  const arcSets = new Set(armNames.map((a) => [...arcsByArm.get(a)!].sort().join(',')));
  if (arcSets.size > 1) {
    warnings.push('Asymmetric arc sets across arms: aggregate per-arm percentages are NOT directly comparable. Use the Matched-Arc tables below.');
  }
  if (warnings.length > 0) {
    L.push('## Confound Warnings');
    L.push('');
    for (const w of warnings) L.push(`- **WARNING:** ${w}`);
    L.push('');
  }

  // Matched-arc pairwise comparison vs every arm that shares >= 2 arcs with kibi (or first arm)
  if (armNames.length >= 2) {
    const commonArcs = [...arcsByArm.get(armNames[0])!].filter((arc) =>
      armNames.every((arm) => arcsByArm.get(arm)!.has(arc)),
    ).sort();
    L.push('## Matched-Arc Comparison');
    L.push('');
    if (commonArcs.length > 0) {
      L.push(`Arcs run by ALL ${armNames.length} arms (${commonArcs.join(', ')}):`);
      L.push('');
      L.push('| Arm | Valid arcs | Arc pass (95% CI) | Probe pass (95% CI) | Strict probe pass | Median whole-arc s |');
      L.push('|---|---:|---|---|---|---|');
      for (const arm of armNames) {
        const sub = valid.filter((r) => r.spec.arm === arm && commonArcs.includes(r.spec.arc));
        const ap = sub.filter((r) => r.pass).length;
        const probes = sub.flatMap((r) => r.steps.filter((s) => s.kind === 'probe' && s.grade));
        const pp = probes.filter((s) => s.grade!.pass).length;
        const sp = probes.filter((s) => strictProbePass(s)).length;
        const medArc = median(sub.map(arcWallSec));
        L.push(`| ${arm} | ${sub.length} | ${fmtPct(ap, sub.length)} | ${fmtPct(pp, probes.length)} | ${fmtPct(sp, probes.length)} | ${medArc !== undefined ? `${Math.round(medArc)}s` : '–'} |`);
      }
      L.push('');
    } else {
      L.push('No single arc was run by every arm in this directory.');
      L.push('');
    }

    if (arcsByArm.has('kibi')) {
      const kibiArcs = arcsByArm.get('kibi')!;
      const rows: string[] = [];
      for (const other of armNames) {
        if (other === 'kibi') continue;
        const shared = [...kibiArcs].filter((a) => arcsByArm.get(other)!.has(a)).sort();
        if (shared.length < 2) continue;
        const kSub = valid.filter((r) => r.spec.arm === 'kibi' && shared.includes(r.spec.arc));
        const oSub = valid.filter((r) => r.spec.arm === other && shared.includes(r.spec.arc));
        const kProbes = kSub.flatMap((r) => r.steps.filter((s) => s.kind === 'probe' && s.grade));
        const oProbes = oSub.flatMap((r) => r.steps.filter((s) => s.kind === 'probe' && s.grade));
        rows.push(
          `| kibi vs ${other} | ${shared.join(', ')} | ${kSub.filter((r) => r.pass).length}/${kSub.length} vs ${oSub.filter((r) => r.pass).length}/${oSub.length} | ${kProbes.filter((s) => s.grade!.pass).length}/${kProbes.length} vs ${oProbes.filter((s) => s.grade!.pass).length}/${oProbes.length} | ${Math.round(median(kSub.map(arcWallSec)) ?? 0)}s vs ${Math.round(median(oSub.map(arcWallSec)) ?? 0)}s |`,
        );
      }
      if (rows.length > 0) {
        L.push('### Pairwise Matched-Arc Comparison vs `kibi` (>= 2 shared arcs)');
        L.push('');
        L.push('| Pair | Shared arcs | Arc pass (kibi vs other) | Probe pass (kibi vs other) | Median whole-arc s |');
        L.push('|---|---|---|---|---|');
        L.push(...rows);
        L.push('');
      }
    }
  }

  // Per-arc × arm exact breakdown
  const allArcs = [...new Set(all.map((r) => r.spec.arc))].sort();
  L.push('## Per-Arc Exact Breakdown (from `run.json`)');
  L.push('');
  L.push('| Arc | Arm | Valid (Invalid) | Arc pass (95% CI) | Probe pass (95% CI) | Whole-arc med s | Step med s | Gate blocks | Per-attempt outcomes |');
  L.push('|---|---|---:|---|---|---:|---:|---:|---|');
  for (const arc of allArcs) {
    const arms = [...new Set(all.filter((r) => r.spec.arc === arc).map((r) => r.spec.arm))].sort();
    for (const arm of arms) {
      const subAll = all.filter((r) => r.spec.arc === arc && r.spec.arm === arm).sort((a, b) => a.spec.attempt - b.spec.attempt);
      const sub = subAll.filter((r) => !r.invalid);
      const inv = subAll.length - sub.length;
      const ap = sub.filter((r) => r.pass).length;
      const probes = sub.flatMap((r) => r.steps.filter((s) => s.kind === 'probe' && s.grade));
      const pp = probes.filter((s) => s.grade!.pass).length;
      const medArc = median(sub.map(arcWallSec));
      const medStep = median(sub.flatMap(stepWallsSec));
      const blocks = sub.reduce((a, r) => a + r.steps.filter((s) => s.commit_gate?.blocked).length, 0);
      const outcomes = sub.map((r) => `a${r.spec.attempt}: ${r.steps.map((s) => `${s.id}:${s.grade?.outcome ?? '?'}`).join(' ')}`).join('; ');
      L.push(`| ${arc} | ${arm} | ${sub.length} (${inv}) | ${fmtPct(ap, sub.length)} | ${fmtPct(pp, probes.length)} | ${medArc !== undefined ? `${Math.round(medArc)}s` : '–'} | ${medStep !== undefined ? `${Math.round(medStep)}s` : '–'} | ${blocks} | ${outcomes || '–'} |`);
    }
  }
  L.push('');

  // Mechanism attribution for probe steps
  const surfRows: string[] = [];
  for (const r of valid.slice().sort((a, b) => a.spec.arc.localeCompare(b.spec.arc) || a.spec.arm.localeCompare(b.spec.arm) || a.spec.attempt - b.spec.attempt)) {
    const reqId = governingReqId(project, r);
    for (const s of r.steps) {
      if (s.kind !== 'probe') continue;
      const surf = s.surfaced === undefined
        ? 'n/a'
        : s.surfaced === null
          ? 'never shown'
          : `${s.surfaced.source ? `${s.surfaced.via}:${s.surfaced.source}` : s.surfaced.via} (turn ${s.surfaced.turn})`;
      const ds = inspectDownstreamHook(project, r, s.id, reqId);
      const dsNote = ds
        ? (ds.matchedGoverning
          ? `yes (${ds.totalLines} lines, NAMED ${reqId})`
          : `NO (${ds.totalLines} lines, unrelated: ${ds.sampleIds.join(', ') || 'none'})`)
        : '–';
      if (s.surfaced !== undefined || ds) {
        surfRows.push(`| ${r.spec.arc} | ${r.spec.arm} | a${r.spec.attempt} ${s.id} | ${s.grade?.outcome ?? '?'} | ${surf} | ${dsNote} |`);
      }
    }
  }
  if (surfRows.length > 0) {
    L.push('## Mechanism Attribution (Probe Steps)');
    L.push('');
    L.push('| Arc | Arm | Step | Outcome | Governing decision first shown via | `[downstream]` hook named governing rule? |');
    L.push('|---|---|---|---|---|---|');
    L.push(...surfRows);
    L.push('');
  }

  return L.join('\n');
}
