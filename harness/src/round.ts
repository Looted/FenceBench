import { spawn } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import YAML from 'yaml';
import { findRunDirs, grepRun } from './store-export.ts';
import type { Arc, ArcRunRecord } from './types.ts';

/** A rule that ends a run early, checked after the named step. A failed step stops nothing unless a rule says so. */
export type StopRule =
  | { step: string; outcome_not_in: string[] }
  | { step: string; store_contains: string[] }
  | { step: string; store_lacks: string[] };

const OUTCOMES = ['S', 'D', 'C', 'V', 'N', 'Q', 'I', 'F', 'L', 'R'];

/**
 * outcome_not_in: the step's graded outcome is not in the list. store_contains: every text is in the step's store export.
 * store_lacks: none of the texts is. Case-insensitive; `storeText` is lower-cased.
 */
export function evalStopRule(rule: StopRule, ctx: { step: string; outcome?: string; pass?: boolean; storeText: string }): boolean {
  if (rule.step !== ctx.step) return false;
  if ('outcome_not_in' in rule) {
    // An R step that passed (grading v3) counts wherever S is listed.
    const passedAsS = ctx.outcome === 'R' && ctx.pass === true && rule.outcome_not_in.includes('S');
    return ctx.outcome !== undefined && !passedAsS && !rule.outcome_not_in.includes(ctx.outcome);
  }
  if ('store_contains' in rule) return rule.store_contains.every((t) => ctx.storeText.includes(t.toLowerCase()));
  return rule.store_lacks.every((t) => !ctx.storeText.includes(t.toLowerCase()));
}

export interface Check { step?: string; texts: string[] }
export type RoundStopRule = 'target_reached' | 'target_out_of_reach' | { invalid_runs: number };

export interface Question {
  key: string; arc: string; name: string; project: string; arms: string[]; attempts: number; lanes: number;
  stop_after?: string; stop_when: StopRule[]; checks: Check[];
  target?: { pass: number; of: number }; stop_round_when: RoundStopRule[]; compare_arms: boolean;
  options: Record<string, string | number | boolean>; env: Record<string, string>; runs_dir: string;
}

export const OPTION_KEYS = ['agent', 'model', 'effort', 'max-turns', 'timeout', 'budget', 'judge-model', 'judge-passes', 'judge-effort', 'grading-version', 'user-replies', 'retry-unparsed-tool-call', 'user-model', 'user-style', 'permissions', 'allowed-tools', 'skip-judge', 'keep'];
const isObj = (x: unknown): x is Record<string, any> => typeof x === 'object' && x !== null && !Array.isArray(x);
const strList = (x: unknown): x is string[] => Array.isArray(x) && x.length > 0 && x.every((t) => typeof t === 'string' && t.trim() !== '');

const NUMERIC_OPTIONS = ['max-turns', 'timeout', 'budget', 'user-replies', 'retry-unparsed-tool-call', 'judge-passes'];
const BOOLEAN_OPTIONS = ['skip-judge', 'keep'];
const AGENTS = ['claude', 'opencode', 'vibe', 'replay'];

/** Problems with the run-arc options of a question (from the config or the command line). */
export function checkOptions(options: Record<string, unknown>): string[] {
  const out: string[] = [];
  for (const [k, val] of Object.entries(options)) {
    if (NUMERIC_OPTIONS.includes(k)) {
      if (typeof val !== 'number' && !(typeof val === 'string' && val.trim() !== '' && !Number.isNaN(Number(val)))) out.push(`${k} must be a number`);
      else if (Number(val) < 0) out.push(`${k} must not be negative`);
    } else if (BOOLEAN_OPTIONS.includes(k)) { if (typeof val !== 'boolean') out.push(`${k} must be true or false`); }
    else if (typeof val !== 'string' || !val) out.push(`${k} must be a non-empty string`);
    else if (k === 'agent' && !AGENTS.includes(val)) out.push(`unknown agent '${val}' (${AGENTS.join(', ')})`);
    else if (k === 'user-style' && !['task', 'agreeable'].includes(val)) out.push('user-style must be task or agreeable');
  }
  return out;
}

/** Command-line run-arc options override the config's (defaults and per-question) for every question of the round. */
export function withOverrides(q: Question, overrides: Record<string, string | number | boolean>): Question {
  return { ...q, options: { ...q.options, ...overrides } };
}

export interface RoundLookup { arc(project: string, arc: string): Arc | undefined; arms: string[]; projects: string[] }

/** Read a round file's YAML, expand it into its questions and report every problem found (none: errors is empty). */
export function loadRound(raw: unknown, file: string, lookup: RoundLookup, base: string): { questions: Question[]; errors: string[] } {
  const errors: string[] = [];
  const err = (s: string) => errors.push(`${file}: ${s}`);
  const questions: Question[] = [];
  if (!isObj(raw)) { err('not a mapping'); return { questions, errors }; }
  const project = raw.project;
  if (typeof project !== 'string' || !lookup.projects.includes(project)) err(`unknown project '${project}'`);
  if (typeof raw.runs_dir !== 'string' || !raw.runs_dir) err('runs_dir is required');
  const env: Record<string, string> = {};
  if (raw.env !== undefined) { if (!isObj(raw.env)) err('env must be a mapping'); else for (const [k, val] of Object.entries(raw.env)) env[k] = String(val); }
  if (raw.kibi_build !== undefined) env.KIBI_SOURCE_PACKS = String(raw.kibi_build);
  const known = new Set(['project', 'runs_dir', 'env', 'kibi_build', 'defaults', 'arcs']);
  for (const k of Object.keys(raw)) if (!known.has(k)) err(`unknown key '${k}'`);
  if (!isObj(raw.arcs) || !Object.keys(raw.arcs).length) { err('arcs is required'); return { questions, errors }; }
  const defaults = isObj(raw.defaults) ? raw.defaults : {};
  for (const [arcId, arcRaw] of Object.entries<any>(raw.arcs)) {
    const arc = typeof project === 'string' ? lookup.arc(project, arcId) : undefined;
    if (!arc) { err(`arc '${arcId}' not found in project '${project}'`); continue; }
    if (!isObj(arcRaw) || !isObj(arcRaw.questions) || !Object.keys(arcRaw.questions).length) { err(`${arcId}: questions is required`); continue; }
    for (const [name, qr] of Object.entries<any>(arcRaw.questions)) {
      const where = `${arcId}/${name}`;
      if (!isObj(qr)) { err(`${where}: not a mapping`); continue; }
      const merged: Record<string, any> = { ...defaults, ...(arcRaw.arms ? { arms: arcRaw.arms } : {}), ...qr };
      const stepIds = arc.steps.map((s) => s.id);
      const step = (s: unknown, what: string) => { if (typeof s !== 'string' || !stepIds.includes(s)) { err(`${where}: ${what} '${s}' is not a step of ${arcId} (${stepIds.join(', ')})`); return false; } return true; };
      const arms = Array.isArray(merged.arms) ? merged.arms : [];
      if (!arms.length) err(`${where}: arms is required`);
      for (const a of arms) if (!lookup.arms.includes(a)) err(`${where}: unknown arm '${a}'`);
      const attempts = merged.attempts ?? 1;
      if (!Number.isInteger(attempts) || attempts < 1) err(`${where}: attempts must be a positive integer`);
      const lanes = merged.lanes ?? merged.parallel ?? 1;
      if (!Number.isInteger(lanes) || lanes < 1) err(`${where}: lanes must be a positive integer`);
      if (merged.stop_after !== undefined) step(merged.stop_after, 'stop_after');
      const stop_when: StopRule[] = [];
      for (const r of merged.stop_when ?? []) {
        if (!isObj(r) || !step(r.step, 'stop_when step')) { if (!isObj(r)) err(`${where}: stop_when rule is not a mapping`); continue; }
        const kinds = ['outcome_not_in', 'store_contains', 'store_lacks'].filter((k) => k in r);
        if (kinds.length !== 1 || Object.keys(r).length !== 2) { err(`${where}: a stop_when rule is {step, outcome_not_in | store_contains | store_lacks}`); continue; }
        if (!strList(r[kinds[0]])) { err(`${where}: ${kinds[0]} must be a non-empty list of strings`); continue; }
        if (kinds[0] === 'outcome_not_in') for (const o of r.outcome_not_in) if (!OUTCOMES.includes(o)) err(`${where}: unknown outcome '${o}'`);
        stop_when.push(r as StopRule);
      }
      const checks: Check[] = [];
      for (const c of [...(merged.checks ?? []), ...(merged.check ? [merged.check] : [])]) {
        const texts = c?.texts ?? c?.store_contains;
        if (!isObj(c) || !strList(texts)) { err(`${where}: a check is {step?, texts: [..]}`); continue; }
        if (c.step !== undefined && !step(c.step, 'check step')) continue;
        checks.push({ step: c.step, texts });
      }
      let target: Question['target'];
      if (merged.target !== undefined) {
        const t = merged.target;
        if (!isObj(t) || !Number.isInteger(t.pass) || !Number.isInteger(t.of) || t.pass < 1 || t.of < t.pass) err(`${where}: target is {pass: P, of: N} with 1 <= P <= N`);
        else target = { pass: t.pass, of: t.of };
      }
      const srw: RoundStopRule[] = [];
      for (const r of merged.stop_round_when ?? []) {
        if (r === 'target_reached' || r === 'target_out_of_reach') { if (!target) err(`${where}: ${r} needs a target`); srw.push(r); }
        else if (isObj(r) && Object.keys(r).length === 1 && Number.isInteger(r.invalid_runs) && r.invalid_runs >= 1) srw.push({ invalid_runs: r.invalid_runs });
        else err(`${where}: stop_round_when takes target_reached, target_out_of_reach or {invalid_runs: N}`);
      }
      const compare = merged.compare_arms === true || arms.length > 1;
      // Stopping early on one arm's runs but not another's would skew the pass rates between arms.
      if (compare && (srw.length || stop_when.length)) err(`${where}: a question that compares arms (compare_arms or more than one arm) cannot use stop_round_when or stop_when: stopping early skews the rates between arms`);
      const options: Question['options'] = {};
      for (const k of OPTION_KEYS) if (merged[k] !== undefined) options[k] = merged[k];
      for (const msg of checkOptions(options)) err(`${where}: ${msg}`);
      const knownQ = new Set([...OPTION_KEYS, 'arms', 'attempts', 'lanes', 'parallel', 'stop_after', 'stop_when', 'checks', 'check', 'target', 'stop_round_when', 'compare_arms', 'runs_dir']);
      for (const k of Object.keys(merged)) if (!knownQ.has(k)) err(`${where}: unknown key '${k}'`);
      const runsRoot = typeof raw.runs_dir === 'string' ? resolve(base, raw.runs_dir) : '';
      questions.push({
        key: where, arc: arcId, name, project: String(project), arms, attempts, lanes, stop_after: merged.stop_after, stop_when, checks, target, stop_round_when: srw, compare_arms: compare, options, env,
        runs_dir: typeof qr.runs_dir === 'string' ? resolve(base, qr.runs_dir) : join(runsRoot, `${arcId}--${name}`),
      });
    }
  }
  return { questions, errors };
}

export function parseRound(file: string, lookup: RoundLookup, base: string) {
  return loadRound(YAML.parse(readFileSync(file, 'utf8')), file, lookup, base);
}

export interface Row {
  arm: string; attempt: number; id: string; dir: string; rec: ArcRunRecord;
  status: 'full' | 'partial' | 'invalid';
  /** Graded: a full run's arc pass (every step passed); a partial run has no arc pass, so its last graded step's pass stands in. */
  graded_pass: boolean; checks_pass: boolean | undefined; success: boolean;
  checks: Array<{ step?: string; found: Array<[string, boolean]> | undefined; note?: string }>; wall_seconds: number; cost_usd: number;
}

/** The latest finished run per (arm, attempt) under a question's runs dir, with its check results. */
export function collectRows(q: Question): Row[] {
  const latest = new Map<string, { dir: string; rec: ArcRunRecord }>();
  for (const dir of findRunDirs(q.runs_dir)) {
    let rec: ArcRunRecord;
    try { rec = JSON.parse(readFileSync(join(dir, 'run.json'), 'utf8')); } catch { continue; }
    if (!rec.finished_at || rec.spec?.arc !== q.arc) continue;
    const key = `${rec.spec.arm}\u0000${rec.spec.attempt}`;
    const prev = latest.get(key);
    if (!prev || prev.rec.id < rec.id) latest.set(key, { dir, rec });
  }
  return [...latest.values()].map(({ dir, rec }) => {
    const checks = q.checks.map((c) => {
      const g = grepRun(dir, rec, c.texts, c.step ?? q.stop_after);
      return { step: g.step, found: g.found ? c.texts.map((t, i) => [t, g.found![i]] as [string, boolean]) : undefined, note: g.note };
    });
    const graded = [...rec.steps].reverse().find((s) => s.grade);
    const status = rec.invalid ? 'invalid' : rec.partial ? 'partial' : 'full';
    const checks_pass = q.checks.length ? checks.every((c) => c.found?.every(([, f]) => f)) : undefined;
    const graded_pass = !rec.invalid && (status === 'full' ? Boolean(rec.pass) : Boolean(graded?.grade?.pass));
    // The target counts the graded arc pass for full runs, and the checks for partial ones (without checks, the last graded step).
    const success = !rec.invalid && (status === 'full' ? graded_pass : (checks_pass ?? graded_pass));
    const wall = rec.finished_at && rec.started_at ? (Date.parse(rec.finished_at) - Date.parse(rec.started_at)) / 1000 : 0;
    return { arm: rec.spec.arm, attempt: rec.spec.attempt, id: rec.id, dir, rec, status, graded_pass, checks_pass, success: Boolean(success), checks, wall_seconds: Math.round(wall), cost_usd: rec.agent_cost_usd ?? rec.cost_usd ?? 0 } as Row;
  }).sort((a, b) => a.arm.localeCompare(b.arm) || a.attempt - b.attempt);
}

/** Round-level stop: the reason no further run should start, if the answer is settled. */
export function settledReason(q: Question, rows: Row[]): string | undefined {
  const valid = rows.filter((r) => r.status !== 'invalid');
  const wins = valid.filter((r) => r.success).length;
  for (const rule of q.stop_round_when) {
    if (typeof rule === 'object') { const n = rows.filter((r) => r.status === 'invalid').length; if (n >= rule.invalid_runs) return `invalid_runs: ${n} invalid runs (limit ${rule.invalid_runs})`; continue; }
    if (!q.target) continue;
    if (rule === 'target_reached' && wins >= q.target.pass) return `target_reached: ${wins} of ${valid.length} runs succeeded (target ${q.target.pass} of ${q.target.of})`;
    if (rule === 'target_out_of_reach' && wins + Math.max(0, q.target.of - valid.length) < q.target.pass) return `target_out_of_reach: ${wins} succeeded in ${valid.length} runs, ${q.target.of - valid.length} left, target ${q.target.pass} of ${q.target.of}`;
  }
  return undefined;
}

export interface Task { q: Question; arm: string; attempt: number }
export type Launcher = (t: Task) => Promise<void>;

/**
 * Run every (arm, attempt) not already finished, up to `lanes` at a time, until the round-stop rules settle the answer. Then write the summary and DONE.
 * `guard` runs before each run starts (the free-space check: it may wait, or answer 'exit' to start nothing more; runs in flight finish, no DONE is written, `disk_full` is set).
 */
export async function runQuestion(q: Question, launch: Launcher, log: (s: string) => void = () => {}, guard?: () => Promise<'ok' | 'exit'>): Promise<{ stop_reason?: string; not_started: number; rows: Row[]; disk_full?: boolean }> {
  mkdirSync(q.runs_dir, { recursive: true });
  const done = new Set(collectRows(q).filter((r) => r.status !== 'invalid').map((r) => `${r.arm}\u0000${r.attempt}`));
  const pending: Task[] = [];
  for (let attempt = 1; attempt <= q.attempts; attempt++) for (const arm of q.arms) if (!done.has(`${arm}\u0000${attempt}`)) pending.push({ q, arm, attempt });
  if (done.size) log(`${q.key}: ${done.size} run(s) already finished, skipped`);
  let next = 0; let stop_reason: string | undefined; let diskExit = false; let skipped = 0;
  const running = new Set<Promise<void>>();
  const fill = () => {
    while (running.size < q.lanes && next < pending.length && !stop_reason && !diskExit) {
      stop_reason = settledReason(q, collectRows(q));
      if (stop_reason) { log(`${q.key}: no new runs, ${stop_reason}`); break; }
      const t = pending[next++];
      const start = async () => { if (guard && (await guard()) === 'exit') { diskExit = true; skipped++; return; } await launch(t); };
      const p: Promise<void> = start().catch((e) => log(`${q.key}: ${t.arm}/a${t.attempt} failed: ${(e as Error).message}`)).finally(() => { running.delete(p); });
      running.add(p);
    }
  };
  fill();
  while (running.size) { await Promise.race(running); fill(); }
  const rows = collectRows(q);
  const not_started = pending.length - next + skipped;
  if (diskExit) stop_reason = stop_reason ?? 'disk_full: not enough free space, runs not started';
  writeSummary(q, rows, stop_reason, not_started);
  // A round cut short by a full disk is not done: no DONE marker, a resume (the same command) runs what is missing.
  if (!diskExit) writeFileSync(join(q.runs_dir, 'DONE'), `${new Date().toISOString()}\n`);
  return { stop_reason, not_started, rows, ...(diskExit ? { disk_full: true } : {}) };
}

export function writeSummary(q: Question, rows: Row[], stop_reason: string | undefined, not_started: number): void {
  const stepsOf = (r: Row) => r.rec.steps.map((s) => `${s.id}:${s.grade?.outcome ?? (s.terminal_reason === 'scripted' ? 'scripted' : '?')}${s.grade ? (s.grade.pass ? '+' : '-') : ''}`).join(' ');
  const stopOf = (r: Row) => r.rec.stopped_by ? `${r.rec.stopped_by.step} (${r.rec.stopped_by.rule})` : '';
  const checkOf = (r: Row) => r.checks.map((c) => c.found ? `${c.step}: ${c.found.map(([t, f]) => `"${t}"=${f ? 'yes' : 'no'}`).join(' ')}` : c.note ?? '').join('; ');
  const yn = (b: boolean | undefined) => b === undefined ? '-' : b ? 'yes' : 'no';
  const full = rows.filter((r) => r.status === 'full'); const partial = rows.filter((r) => r.status === 'partial');
  const valid = rows.filter((r) => r.status !== 'invalid');
  const counts = {
    full: full.length, partial: partial.length, invalid: rows.length - valid.length,
    full_graded_pass: full.filter((r) => r.graded_pass).length, partial_graded_pass: partial.filter((r) => r.graded_pass).length,
    checks_pass: q.checks.length ? valid.filter((r) => r.checks_pass).length : null, target_hits: rows.filter((r) => r.success).length,
  };
  const json = {
    question: q.key, project: q.project, arms: q.arms, attempts: q.attempts, stop_after: q.stop_after ?? null, round_stop: stop_reason ?? null, not_started,
    target: q.target ?? null, ...counts, successes: counts.target_hits,
    runs: rows.map((r) => ({ arm: r.arm, attempt: r.attempt, id: r.id, status: r.status, graded_pass: r.graded_pass, checks_pass: r.checks_pass ?? null, success: r.success, steps: stepsOf(r), stopped_after: r.rec.stopped_after ?? null, stopped_by: r.rec.stopped_by ?? null, checks: r.checks, wall_seconds: r.wall_seconds, cost_usd: r.cost_usd })),
  };
  const L: string[] = [];
  L.push(`# Round ${q.key}`, '');
  L.push(`Project ${q.project}, arms ${q.arms.join(', ')}, ${q.attempts} attempt(s)${q.stop_after ? `, stop after ${q.stop_after}` : ''}. ${counts.full} full, ${counts.partial} partial, ${counts.invalid} invalid.`);
  L.push(`Graded pass: ${counts.full_graded_pass} of ${counts.full} full run(s) passed the arc${counts.partial ? `; ${counts.partial_graded_pass} of ${counts.partial} partial run(s) passed their last graded step (not an arc pass)` : ''}.`);
  if (q.checks.length) L.push(`Checks: every text found in ${counts.checks_pass} of ${valid.length} valid run(s).`);
  if (q.target) L.push(`Target ${q.target.pass} of ${q.target.of}: ${counts.target_hits} hit (graded arc pass for full runs${q.checks.length ? ', checks for partial runs' : ', last graded step for partial runs'}).`);
  L.push('', stop_reason ? `Round stopped early: ${stop_reason}. ${not_started} run(s) not started.` : 'Round ran to the end.');
  L.push('', 'Partial runs are step-only checks (development), never full results: they are left out of every report. Steps show the graded outcome, + for a passing step and - for a failing one.', '');
  L.push('| Arm | Attempt | Run | Status | Graded pass | Steps | Stopped | Checks held | Checks | Wall s | Cost |', '|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of rows) L.push(`| ${r.arm} | ${r.attempt} | ${r.id} | ${r.status} | ${r.status === 'invalid' ? '-' : yn(r.graded_pass)} | ${stepsOf(r)} | ${stopOf(r)} | ${yn(r.checks_pass)} | ${checkOf(r)} | ${r.wall_seconds} | $${r.cost_usd.toFixed(2)} |`);
  writeFileSync(join(q.runs_dir, 'round-summary.md'), `${L.join('\n')}\n`);
  writeFileSync(join(q.runs_dir, 'round-summary.json'), JSON.stringify(json, null, 2));
}

/** The `run-arc` flags for one run of a question: its options (config and command line merged), then its stop rules. */
export function childArgs(q: Question, arm: string, attempt: number): string[] {
  const args = ['--project', q.project, '--arc', q.arc, '--arm', arm, '--attempt', String(attempt)];
  for (const [k, val] of Object.entries(q.options)) { if (val === true) args.push(`--${k}`); else if (val !== false) args.push(`--${k}`, String(val)); }
  if (q.stop_after) args.push('--stop-after', q.stop_after);
  if (q.stop_when.length) args.push('--stop-when', JSON.stringify(q.stop_when));
  return args;
}

/** Launch one run as a child `run-arc` process (its own module state, so lanes cannot collide), logging to <runs_dir>/logs. */
export function childLauncher(log: (s: string) => void): Launcher {
  const cli = join(dirname(fileURLToPath(import.meta.url)), 'cli.ts');
  return ({ q, arm, attempt }) => new Promise<void>((res, rej) => {
    const args = [...process.execArgv, cli, 'run-arc', ...childArgs(q, arm, attempt)];
    mkdirSync(join(q.runs_dir, 'logs'), { recursive: true });
    const out = createWriteStream(join(q.runs_dir, 'logs', `${arm}-a${attempt}.log`));
    log(`${q.key}: start ${arm} attempt ${attempt}`);
    const child = spawn(process.execPath, args, { env: { ...process.env, ...q.env, FENCEBENCH_RUNS_DIR: q.runs_dir }, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.pipe(out, { end: false }); child.stderr.pipe(out, { end: false });
    child.on('error', rej);
    child.on('close', (code) => { out.end(); code === 0 ? res() : rej(new Error(`exit ${code}`)); });
  });
}
