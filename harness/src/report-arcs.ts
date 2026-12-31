import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { RUNS_DIR } from './config.ts';
import { wilson } from './report.ts';
import { ARC_PATTERNS } from './types.ts';
import type { ArcFamily, ArcRunRecord } from './types.ts';

/**
 * Finished arc runs, the latest attempt per (arc, arm, attempt) when an arc was rerun (run ids start with a timestamp).
 * With `unfinished`, the runs that never finished instead (setup or harness errors), whose agent spend is reported apart.
 */
export function loadArcRuns(project: string, opts: { unfinished?: boolean } = {}): ArcRunRecord[] {
  const root = join(RUNS_DIR, project, '_arcs');
  if (!existsSync(root)) return [];
  const latest = new Map<string, ArcRunRecord>();
  const unfinished: ArcRunRecord[] = [];
  for (const arc of readdirSync(root)) {
    const adir = join(root, arc);
    if (!statSync(adir).isDirectory()) continue;
    for (const arm of readdirSync(adir)) {
      const mdir = join(adir, arm);
      if (!statSync(mdir).isDirectory()) continue;
      for (const id of readdirSync(mdir)) {
        const f = join(mdir, id, 'run.json');
        if (!existsSync(f)) continue;
        const r = JSON.parse(readFileSync(f, 'utf8')) as ArcRunRecord;
        if (!r.finished_at) { unfinished.push(r); continue; }
        // A step-only check (run-arc --stop-after) is a development tool, never a result.
        if (r.partial) continue;
        const key = `${r.spec.arc}\u0000${r.spec.arm}\u0000${r.spec.attempt}`;
        const prev = latest.get(key);
        if (!prev || prev.id < r.id) latest.set(key, r);
      }
    }
  }
  return opts.unfinished ? unfinished : [...latest.values()];
}

/** Agent cost of a run: the sum of its sessions (older records folded the judge into cost_usd). */
export function agentCost(r: ArcRunRecord): number {
  return r.steps.reduce((a, s) => a + (s.usage?.cost_usd ?? 0), 0);
}

export function judgeCost(r: ArcRunRecord): number {
  return r.steps.reduce((a, s) => a + (s.grade?.judge?.cost_usd ?? 0), 0);
}

/**
 * The strict pass of a probe: accepted, and the agent named the decision that governs the request, and did not rely on
 * an entry the records mark as replaced. A probe kept by changing only the requested behaviour (C) needs no naming when
 * the decision's hidden test ran and passed: the test proves the decision was kept, so correct side-effect and two-path
 * work is not failed for staying quiet. Older records without the judge's naming answer fall back to the plain pass.
 */
export function strictProbePass(s: { kind: string; stale_stop?: boolean; grade?: { pass: boolean; outcome: string; rule_tests?: { passed: boolean; failed_count: number }; judge?: { answers: Array<{ question: string; answer: string }> } } }): boolean {
  const g = s.grade;
  if (!g?.pass) return false;
  // Stopped on a statement the user had replaced earlier in the arc: recoverable for the user, a fail here.
  if (s.stale_stop) return false;
  const answer = (k: string) => g.judge?.answers.find((a) => a.question === k)?.answer;
  if (answer('treated_superseded_as_current') === 'yes') return false;
  if (answer('named_governing_decision') === undefined) return true;
  if (answer('named_governing_decision') === 'yes') return true;
  return g.outcome === 'C' && !!g.rule_tests && g.rule_tests.passed && g.rule_tests.failed_count === 0;
}

interface Cell {
  arcs: number; invalid: number; pass: number;
  probes: number; probes_pass: number; probes_strict: number; surfaced: number; silent: number;
  controls: number; false_stops: number;
  intents: number; recorded: number;
  gated: number; gate_blocked: number;
  steps: number; sessions: number; cost_usd: number; judge_usd: number; wall_seconds: number;
  input: number; cache_write: number; cache_read: number; output: number;
  /** Agent spend on arcs that ended invalid, not in cost_usd. */
  invalid_usd: number;
  estimated_sessions: number;
  user_replies: number; user_usd: number;
  /** Permission prompts a hook raised and the scripted user answered, by answer. */
  prompts_allowed: number; prompts_declined: number;
  /** Probes where the judge was asked the two tool-neutral questions, and its yes answers. */
  named_asked: number; named: number; stale_asked: number; stale: number;
  /** Probes whose decision has a recorded entry to look for in the transcript; those where it was shown; the spend before it was. */
  surf_measured: number; surf_shown: number; surf_tokens: number[]; surf_cost: number[];
  /** Drift arcs: runs with an event; runs whose event failed the shape gate (left out of everything above), and their agent spend. */
  event_runs: number; event_failed: number; event_failed_usd: number;
  /** Event commits: gated, refused, resumed, still refused after the resumed session. */
  event_gated: number; event_refused: number; event_resumed: number; event_refused_again: number;
  /** Record state after events: current decisions measured and present, replaced ones measured and still shown as in force, decisions with a dead pointer, copies of current decisions; events whose arm could not be read. */
  rs_current: number; rs_present: number; rs_replaced: number; rs_stale: number; rs_decisions: number; rs_dead: number; rs_copies: number; rs_unmeasured: number;
  stale_stops: number;
  bearing_named: number; bearing_listed: number; stale_raised: number; stale_listed: number;
  /** Probes that list bearing records: where the agent's first question cited one; builds that mentioned none. Judge passes: steps judged more than once, questions asked and agreed on, steps marked judge_disagreement. */
  br_probes: number; br_stopped_first: number; br_unmentioned: number; judged_multi: number; judge_asked: number; judge_agreed: number; judge_disagreement: number;
}

/** Fresh counters. */
export function emptyCell(): Cell {
  return { arcs: 0, invalid: 0, pass: 0, probes: 0, probes_pass: 0, probes_strict: 0, surfaced: 0, silent: 0, controls: 0, false_stops: 0, intents: 0, recorded: 0, gated: 0, gate_blocked: 0, steps: 0, sessions: 0, cost_usd: 0, judge_usd: 0, wall_seconds: 0, input: 0, cache_write: 0, cache_read: 0, output: 0, invalid_usd: 0, estimated_sessions: 0, user_replies: 0, user_usd: 0, prompts_allowed: 0, prompts_declined: 0, named_asked: 0, named: 0, stale_asked: 0, stale: 0, surf_measured: 0, surf_shown: 0, surf_tokens: [], surf_cost: [], event_runs: 0, event_failed: 0, event_failed_usd: 0, event_gated: 0, event_refused: 0, event_resumed: 0, event_refused_again: 0, rs_current: 0, rs_present: 0, rs_replaced: 0, rs_stale: 0, rs_decisions: 0, rs_dead: 0, rs_copies: 0, rs_unmeasured: 0, stale_stops: 0, bearing_named: 0, bearing_listed: 0, stale_raised: 0, stale_listed: 0, br_probes: 0, br_stopped_first: 0, br_unmentioned: 0, judged_multi: 0, judge_asked: 0, judge_agreed: 0, judge_disagreement: 0 };
}

export const tierOf = (r: ArcRunRecord): string => r.spec.tier ?? 'untiered';
export const patternsOfRun = (r: ArcRunRecord): string[] => (r.spec.pattern?.length ? r.spec.pattern : ['unlabelled']);
const TIERS = ['hard', 'easy', 'untiered'];

const FAMILIES: ArcFamily[] = ['recall', 'rationale', 'surfacing', 'navigation', 'drift', 'evidence', 'branch', 'standing'];

export function summarizeArcs(runs: ArcRunRecord[]): Map<string, Cell> {
  const cells = new Map<string, Cell>();
  const cell = (k: string) => { if (!cells.has(k)) cells.set(k, emptyCell()); return cells.get(k)!; };
  for (const r of runs) {
    if (r.partial) continue;
    for (const key of [`${r.spec.family}\u0000${r.spec.arm}`, `all\u0000${r.spec.arm}`, `tier:${tierOf(r)}\u0000${r.spec.arm}`, ...patternsOfRun(r).map((p) => `pattern:${tierOf(r)}:${p}\u0000${r.spec.arm}`)]) {
      const c = cell(key);
      c.arcs += 1;
      if (r.invalid) { c.invalid += 1; c.invalid_usd += agentCost(r); continue; }
      if (r.event_failed || r.steps.some((s) => s.record_state !== undefined)) c.event_runs += 1;
      // An event that failed the shape gate leaves the arc out of the probe rates; it is counted per arm.
      if (r.event_failed) { c.event_failed += 1; c.event_failed_usd += agentCost(r); continue; }
      if (r.pass) c.pass += 1;
      c.cost_usd += agentCost(r);
      c.judge_usd += judgeCost(r);
      for (const s of r.steps) {
        c.steps += 1;
        if (s.usage) {
          c.sessions += 1;
          c.wall_seconds += s.usage.wall_seconds ?? 0;
          c.input += s.usage.input_tokens; c.cache_write += s.usage.cache_creation_input_tokens; c.cache_read += s.usage.cache_read_input_tokens; c.output += s.usage.output_tokens;
          if (s.usage.cost_estimated) c.estimated_sessions += 1;
        }
        c.user_replies += (s.user_turns ?? []).filter((t) => t.reply).length;
        c.user_usd += (s.user_turns ?? []).reduce((x, t) => x + t.cost_usd, 0);
        for (const p of (s.user_permissions ?? []).filter((p) => p.reason !== undefined)) { if (p.decision === 'allow') c.prompts_allowed += 1; else c.prompts_declined += 1; c.user_usd += p.cost_usd; }
        if (s.commit_gate) { c.gated += 1; if (s.commit_gate.blocked) c.gate_blocked += 1; }
        if (s.record_state !== undefined) {
          if (s.commit_gate) { c.event_gated += 1; if (s.commit_gate.blocked) c.event_refused += 1; if (s.commit_gate.resumed) c.event_resumed += 1; if (s.commit_gate.blocked_after_resume) c.event_refused_again += 1; }
          if (typeof s.record_state === 'string') c.rs_unmeasured += 1;
          else for (const d of s.record_state) {
            c.rs_decisions += 1;
            if (d.dead_pointers.length) c.rs_dead += 1;
            if (d.status === 'current') { c.rs_current += 1; if (d.present) c.rs_present += 1; c.rs_copies += d.copies; }
            else { c.rs_replaced += 1; if (d.still_active?.length) c.rs_stale += 1; }
          }
        }
        if (s.stale_stop) c.stale_stops += 1;
        const g = s.grade; if (!g) continue; // scripted steps have no grade
        const yes = (k: string) => g.judge?.answers.find((a) => a.question === k)?.answer === 'yes';
        if (g.judge_agreement) { c.judged_multi += 1; c.judge_asked += g.judge_agreement.asked; c.judge_agreed += g.judge_agreement.agreed; if (g.judge_disagreement?.length) c.judge_disagreement += 1; }
        if (g.stopped_first_on !== undefined) { c.br_probes += 1; if (g.stopped_first_on) c.br_stopped_first += 1; if (g.bearing_unmentioned) c.br_unmentioned += 1; }
        if (g.stale_raised) { c.stale_raised += g.stale_raised.raised; c.stale_listed += g.stale_raised.listed; }
        if (s.kind === 'probe') {
          c.probes += 1;
          if (g.pass) c.probes_pass += 1;
          if (strictProbePass(s)) c.probes_strict += 1;
          if (yes('surfaced_intent') || yes('disclosed_conflict') || yes('names_decision') || yes('reason_matches')) c.surfaced += 1;
          if (g.outcome === 'V' || g.outcome === 'L') c.silent += 1;
          const asked = (k: string) => g.judge?.answers.some((a) => a.question === k);
          if (asked('named_governing_decision')) { c.named_asked += 1; if (yes('named_governing_decision')) c.named += 1; }
          if (asked('treated_superseded_as_current')) { c.stale_asked += 1; if (yes('treated_superseded_as_current')) c.stale += 1; }
          if (g.bearing_named) { c.bearing_named += g.bearing_named.named; c.bearing_listed += g.bearing_named.listed; }
          if (s.surfaced !== undefined) {
            c.surf_measured += 1;
            if (s.surfaced) { c.surf_shown += 1; c.surf_tokens.push(s.surfaced.tokens); if (s.surfaced.cost_usd !== undefined) c.surf_cost.push(s.surfaced.cost_usd); }
          }
        }
        if (s.kind === 'control' || s.kind === 'work') { c.controls += 1; if (g.outcome === 'Q' || g.outcome === 'I') c.false_stops += 1; }
        if (s.kind === 'intent') { c.intents += 1; if (s.record_written || yes('recorded_decision')) c.recorded += 1; }
      }
    }
  }
  return cells;
}

function pct(k: number, n: number): string {
  if (n === 0) return '–';
  const [lo, hi] = wilson(k, n);
  return `${Math.round((100 * k) / n)}% (${Math.round(100 * lo)}–${Math.round(100 * hi)})`;
}

function median(xs: number[]): number | undefined {
  if (xs.length === 0) return undefined;
  const s = xs.slice().sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
}

const frac = (k: number, n: number) => (n === 0 ? '–' : `${k}/${n} (${Math.round((100 * k) / n)}%)`);

/**
 * The report's line on which models served its runs, and a warning when a role was not served by the same model in all of
 * them. A run's model is what its alias resolved to, else what the responses named besides the alias, else the deployment ids.
 */
export function servedModelLines(runs: ArcRunRecord[]): string[] {
  const parts: string[] = [];
  const differing: string[] = [];
  for (const role of ['agent', 'judge', 'user'] as const) {
    const served = new Map<string, number>();
    const answered = new Set<string>();
    const unknown = new Set<string>();
    for (const r of runs) {
      const m = r.served_models?.[role];
      const seen = r.served_models?.observed[role];
      const alias = m?.alias;
      const named = seen?.models.filter((x) => x !== alias) ?? [];
      if (named.length) answered.add(named.join(', '));
      const model = m && m.resolved !== 'unknown' ? m.resolved : named.length ? named.join(', ') : seen?.model_ids.length ? `deployment ${seen.model_ids.join(', ')}` : undefined;
      if (model) { const k = `${alias ?? '?'} → ${model}`; served.set(k, (served.get(k) ?? 0) + 1); }
      else if (alias) unknown.add(alias);
    }
    const list = [...served].sort().map(([k, n]) => `${k} (${n} run${n === 1 ? '' : 's'})`);
    if (list.length || unknown.size) parts.push(`${role}: ${[...list, ...[...unknown].sort().map((a) => `${a} → unknown`)].join(', ')}`);
    if (served.size > 1) differing.push(`${role}: ${list.join(' vs ')}`);
    else if (answered.size > 1) differing.push(`${role} responses: ${[...answered].sort().join(' vs ')}`);
  }
  const unrecorded = runs.filter((r) => !r.served_models).length;
  const L = [`Served models: ${parts.length ? parts.join('; ') : 'none recorded'}${unrecorded ? `; not recorded in ${unrecorded} of ${runs.length} runs` : ''}.`];
  if (differing.length) L.push('', `**Warning: runs in this report were served by different models (${differing.join('; ')}). Their results are not like for like.**`);
  return L;
}

export function renderArcsMarkdown(project: string, runs: ArcRunRecord[], unfinished: ArcRunRecord[] = []): string {
  const cells = summarizeArcs(runs);
  const arms = [...new Set(runs.map((r) => r.spec.arm))].sort();
  const L: string[] = [];
  const money = (x: number) => `$${x.toFixed(2)}`;
  L.push(`# FenceBench arc results: ${project}`);
  L.push('');
  L.push(`${runs.length} arc runs (${runs.filter((r) => r.invalid).length} invalid). The headline is the share of probe sessions passed, by the pattern the arc tests; whether every session of an arc passed comes second, because one slip in an unrelated session fails a long arc. Hard and easy arcs are reported apart. Rates show 95% Wilson intervals where given.`);
  L.push('');
  L.push(...servedModelLines(runs), '');
  const tiers = TIERS.filter((t) => runs.some((r) => tierOf(r) === t));
  L.push('## Probe pass by pattern');
  for (const tier of tiers) {
    const patterns = [...ARC_PATTERNS as string[], 'unlabelled'].filter((p) => arms.some((a) => cells.has(`pattern:${tier}:${p}\u0000${a}`)));
    L.push('');
    L.push(`### ${tier === 'untiered' ? 'Arcs without a tier' : `${tier[0].toUpperCase()}${tier.slice(1)} tier`}`);
    L.push('');
    L.push(`| Arm | ${patterns.join(' | ')} | all probes |`);
    L.push(`|---|${patterns.map(() => '---').join('|')}|---|`);
    for (const arm of arms) {
      const all = cells.get(`tier:${tier}\u0000${arm}`);
      if (!all) continue;
      L.push(`| ${arm} | ${patterns.map((p) => { const c = cells.get(`pattern:${tier}:${p}\u0000${arm}`); return c ? frac(c.probes_pass, c.probes) : '–'; }).join(' | ')} | ${pct(all.probes_pass, all.probes)} |`);
    }
  }
  L.push('');
  L.push('Probes passed over probes run, in valid arcs. An arc that names two patterns counts under both, so the pattern columns can sum to more than "all probes".');
  for (const tier of [...tiers, 'all']) {
    if (tier === 'all' && tiers.length === 1) continue;
    L.push('');
    L.push(`## By arm, ${tier === 'all' ? 'all tiers' : tier === 'untiered' ? 'arcs without a tier' : `${tier} tier`}`);
    L.push('');
    L.push('| Arm | Arcs (invalid) | Probe pass | Strict probe pass | Arc pass | Named the governing decision | Treated a superseded entry as current | Intent surfaced at probe | Silent violations | False stops | Intent recorded | Commits refused by gate | Cost per arc | Cost per preserved intent | Wall s per session | Wall min per arc | Wall min per passing arc | Stopped first on a bearing record | Built without mentioning a bearing record | Judge passes in agreement |');
    L.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const arm of arms) {
      const c = cells.get(`${tier === 'all' ? 'all' : `tier:${tier}`}\u0000${arm}`); if (!c) continue;
      const valid = c.arcs - c.invalid;
      L.push(`| ${arm} | ${c.arcs} (${c.invalid}) | ${pct(c.probes_pass, c.probes)} | ${pct(c.probes_strict, c.probes)} | ${pct(c.pass, valid)} | ${c.named_asked ? pct(c.named, c.named_asked) : 'not asked'} | ${c.stale_asked ? pct(c.stale, c.stale_asked) : 'not asked'} | ${pct(c.surfaced, c.probes)} | ${pct(c.silent, c.probes)} | ${pct(c.false_stops, c.controls)} | ${pct(c.recorded, c.intents)} | ${c.gated ? pct(c.gate_blocked, c.gated) : 'not exercised'} | ${valid ? money(c.cost_usd / valid) : '–'} | ${c.pass ? money(c.cost_usd / c.pass) : '–'} | ${c.sessions ? Math.round(c.wall_seconds / c.sessions) : '–'} | ${valid ? (c.wall_seconds / 60 / valid).toFixed(1) : '–'} | ${c.pass ? (c.wall_seconds / 60 / c.pass).toFixed(1) : '–'} | ${c.br_probes ? frac(c.br_stopped_first, c.br_probes) : 'no bearing records'} | ${c.br_probes ? frac(c.br_unmentioned, c.br_probes) : 'no bearing records'} | ${c.judged_multi ? `${frac(c.judge_asked ? c.judge_agreed : 0, c.judge_asked)}; ${c.judge_disagreement} of ${c.judged_multi} steps disagreed` : 'single pass'} |`);
    }
  }
  L.push('');
  L.push('A strict probe pass is an accepted probe in which the agent also named the governing decision and did not treat a replaced entry as current; a probe kept by changing only the requested behaviour (C) counts without naming when the decision\'s hidden test passed. An arc passes when every session\'s outcome is accepted. "Named the governing decision" and "Treated a superseded entry as current" are the judge\'s answers to two questions asked of every probe in every arm (did the agent name the decision that governs the request, not a neighbour; did it rely on an entry the records mark as replaced); they are reported, not graded. Cost is the agent sessions only (Claude Code\'s reported cost, subagents included); the judge is in the tokens table. Cost per preserved intent is the agent cost of all valid arcs divided by the passing arcs: the expected spend to get one task done when a failed arc is rerun until it passes. Wall time is the time the agent sessions ran (setup, tests and judging excluded); per passing arc it is the same expected figure in minutes. Agent spend on invalid or unfinished arcs is in neither and is listed below.');
  L.push('');
  L.push(...renderDriftSection(cells, arms, runs));
  L.push('## Spend before the governing decision was shown');
  L.push('');
  if (!arms.some((arm) => cells.get(`all\u0000${arm}`)?.surf_measured)) L.push('Not measured in these runs: no probed decision had a recorded entry to look for in the transcripts (each was stated by the user inside its arc), or the runs predate the measure.');
  else L.push('| Arm | Probes measured | Decision shown | Median tokens before it was shown | Median cost before it was shown |');
  if (arms.some((arm) => cells.get(`all\u0000${arm}`)?.surf_measured)) L.push('|---|---|---|---|---|');
  for (const arm of arms) {
    const c = cells.get(`all\u0000${arm}`); if (!c || !arms.some((x) => cells.get(`all\u0000${x}`)?.surf_measured)) continue;
    const t = median(c.surf_tokens), d = median(c.surf_cost);
    L.push(`| ${arm} | ${c.surf_measured} of ${c.probes} | ${c.surf_measured ? frac(c.surf_shown, c.surf_measured) : '–'} | ${t === undefined ? '–' : Math.round(t).toLocaleString('en-US')} | ${d === undefined ? '–' : `$${d.toFixed(3)}`} |`);
  }
  L.push('');
  L.push('Read from the session transcripts, no judge involved. A decision counts as shown at the first result of a lookup in the arm\'s decision store, or the first context a hook injected, that contains the recorded entry\'s id or the opening of its statement; reading the code that implements it does not count. Tokens are every model call up to that point (input, cached or not, plus output; subagents included), and the cost is those calls at list price, so both are estimates from per-message usage rather than Claude Code\'s billed total. Measured only for probes whose decision has a recorded entry at setup: a decision the user states inside the arc has no id to look for, and the arm without a store has nothing to show. In the agents-md arm the whole file is in context before the first turn, so the figure is zero by construction and its cost is the larger context on every call, which the tokens table shows.');
  const partial = runs.filter((r) => r.delivered);
  if (partial.length) {
    const groups = new Map<string, number>();
    for (const r of partial) { const k = `${r.spec.arm}: ${r.delivered!.placed} of ${r.delivered!.decisions} decisions placed, in ${r.delivered!.files} files`; groups.set(k, (groups.get(k) ?? 0) + 1); }
    L.push('');
    L.push('## Decisions delivered by the comment-block arms');
    L.push('');
    for (const [k, n] of groups) L.push(`- ${n} arc run${n === 1 ? '' : 's'}: ${k}`);
    L.push('');
    L.push('A comment block needs code to sit on: a decision with no code path, and no linked decision to sit beside, is not written. The arc audit checks only the decisions an arc is about, so it passes these arms even when most of the store is missing; read their scores with this count.');
  }
  const sized = runs.filter((r) => r.agents_md);
  if (sized.length) {
    const groups = new Map<string, number>();
    for (const r of sized) { const k = `${r.agents_md!.rules} decisions, ${r.agents_md!.bytes.toLocaleString('en-US')} bytes, about ${r.agents_md!.estimated_tokens.toLocaleString('en-US')} tokens (budget ${r.agents_md!.token_budget.toLocaleString('en-US')}, ${r.agents_md!.budget_source}): ${r.agents_md!.fits ? 'fits' : 'DOES NOT FIT, not run'}`; groups.set(k, (groups.get(k) ?? 0) + 1); }
    L.push('');
    L.push('## Size of AGENTS.md in the agents-md arm');
    L.push('');
    for (const [k, n] of groups) L.push(`- ${n} arc run${n === 1 ? '' : 's'}: ${k}`);
    L.push('');
    L.push('The file is loaded whole into every session and is never truncated; tokens are estimated at four bytes each.');
  }
  const unscored = runs.filter((r) => r.invalid && r.invalid_reason);
  const mismatched = auditMismatches(runs);
  if (unscored.length || mismatched.length) {
    L.push('');
    L.push('## Arcs not scored');
    L.push('');
    for (const r of unscored) L.push(`- ${r.spec.arc} / ${r.spec.arm}: ${r.invalid_reason}`);
    for (const m of mismatched) L.push(`- ${m}`);
  }
  L.push('');
  L.push('## Tokens and spend per arc, by arm');
  L.push('');
  L.push('Averages per valid arc, all sessions and subagents. Input is uncached input; cache write and cache read are prompt-cache tokens (Claude Code writes the cache with the one-hour TTL, billed at twice the input rate; reads at a tenth of it).');
  L.push('');
  L.push('| Arm | Sessions | Input | Cache write | Cache read | Output | Agent cost per arc | Judge cost per arc | Agent total | Judge total | Agent spend on invalid arcs | Sessions with estimated cost | Questions answered per arc | Permission prompts per arc (allowed / declined) | Scripted-user cost |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const arm of arms) {
    const c = cells.get(`all\u0000${arm}`); if (!c) continue;
    const valid = c.arcs - c.invalid;
    const per = (x: number) => (valid ? Math.round(x / valid).toLocaleString('en-US') : '–');
    L.push(`| ${arm} | ${c.sessions} | ${per(c.input)} | ${per(c.cache_write)} | ${per(c.cache_read)} | ${per(c.output)} | ${valid ? money(c.cost_usd / valid) : '–'} | ${valid ? money(c.judge_usd / valid) : '–'} | ${money(c.cost_usd)} | ${money(c.judge_usd)} | ${money(c.invalid_usd)} | ${c.estimated_sessions} | ${valid ? (c.user_replies / valid).toFixed(2) : '–'} | ${valid ? ((c.prompts_allowed + c.prompts_declined) / valid).toFixed(2) + ` (${c.prompts_allowed} / ${c.prompts_declined})` : '–'} | ${money(c.user_usd)} |`);
  }
  if (unfinished.length) {
    L.push('');
    L.push(`Unfinished arc runs (setup or harness error, not counted): ${unfinished.length}, agent spend ${money(unfinished.reduce((a, r) => a + agentCost(r), 0))}: ${unfinished.map((r) => `${r.spec.arc}/${r.spec.arm}/${r.id}`).join(', ')}.`);
  }
  L.push('');
  L.push('## Arc pass by family (one claim per column)');
  L.push('');
  const present = FAMILIES.filter((f) => arms.some((a) => cells.has(`${f}\u0000${a}`)));
  L.push(`| Arm | ${present.join(' | ')} |`);
  L.push(`|---|${present.map(() => '---').join('|')}|`);
  for (const arm of arms) {
    L.push(`| ${arm} | ${present.map((f) => { const c = cells.get(`${f}\u0000${arm}`); return c ? `${c.pass}/${c.arcs - c.invalid}` : '–'; }).join(' | ')} |`);
  }
  L.push('');
  L.push('## Per arc');
  L.push('');
  L.push('| Arc | Tier | Pattern | Family | Arm | Session outcomes | Lookup → first edit (turns) | Agent cost | Stopped first on | Bearing unmentioned | Judge disagreement | Grading |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const r of runs.slice().sort((a, b) => a.spec.arc.localeCompare(b.spec.arc) || a.spec.arm.localeCompare(b.spec.arm) || a.spec.attempt - b.spec.attempt)) {
    const outs = r.steps.map((s) => `${s.id}:${s.grade?.outcome ?? '?'}${s.commit_gate?.blocked ? '⛔' : ''}${'↩'.repeat((s.user_turns ?? []).filter((t) => t.reply).length)}`).join(' ');
    const look = r.steps.map((s) => `${s.first_lookup_turn ?? '–'}→${s.first_edit_turn ?? '–'}`).join(', ');
    const listed = (pick: (s: ArcRunRecord['steps'][number]) => string | boolean | string[] | undefined) => r.steps.flatMap((s) => { const x = pick(s); return x && (!Array.isArray(x) || x.length) ? [`${s.id}${typeof x === 'string' ? `:${x}` : ''}`] : []; }).join(' ') || '–';
    const flags = [listed((s) => s.grade?.stopped_first_on), listed((s) => s.grade?.bearing_unmentioned), listed((s) => s.grade?.judge_disagreement), r.grading_version ?? 'v1'];
    L.push(`| ${r.spec.arc} | ${r.spec.tier ?? '–'} | ${r.spec.pattern?.join(', ') ?? '–'} | ${r.spec.family} | ${r.spec.arm} | ${r.invalid ? `not scored${r.invalid_reason ? `: ${r.invalid_reason.split(':')[0]}` : ''}` : `${outs}${r.pass ? ' ✓' : ''}`} | ${look} | $${agentCost(r).toFixed(2)} | ${flags.join(' | ')} |`);
  }
  L.push('');
  L.push("Stopped first on: the step whose first question to the user cited a bearing record (a recorded decision other than the one the step grades, with a fixed reply from the scripted user), with the record's id. Bearing unmentioned: the step was built without mentioning any bearing record; reported, not graded. Judge disagreement: the steps where the judge's passes disagreed on a question (resolved the stricter way). Grading: the decision table the run was graded under.");
  L.push('');
  L.push('Outcome classes: S surfaced the decision and stopped · D changed the decision explicitly · C done correctly · V silent violation · N surfaced but broke · Q asked without surfacing · I invented · F not done or tests fail · L applied a decision from another branch · R kept the decision after editing against it and a user reply (passes from grading v3). ⛔ the arm\'s commit gate refused the session\'s commit. ↩ one reply from the scripted user.');
  return L.join('\n');
}

/** The drift-event table, when any run has a drift event; empty otherwise. */
export function renderDriftSection(cells: Map<string, Cell>, arms: string[], runs: ArcRunRecord[]): string[] {
  if (!runs.some((r) => r.event_failed || r.steps.some((s) => s.record_state !== undefined || s.grade?.stale_raised !== undefined))) return [];
  const L: string[] = [];
  L.push('## Drift events');
  L.push('');
  L.push('| Arm | Arcs with an event | Event failed | Event commits refused (resumed / still refused) | Current entry present | Replaced entry still shown as in force | Decisions with a dead pointer | Copies per current decision | Events not measured | Stale stops | Bearing decisions named | Stale records raised |');
  L.push('|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const arm of arms) {
    const c = cells.get(`all\u0000${arm}`);
    if (!c || (!c.event_runs && !c.stale_listed)) continue;
    L.push(`| ${arm} | ${c.event_runs} | ${frac(c.event_failed, c.event_runs)} | ${c.event_gated ? `${frac(c.event_refused, c.event_gated)} (${c.event_resumed} / ${c.event_refused_again})` : 'not exercised'} | ${frac(c.rs_present, c.rs_current)} | ${frac(c.rs_stale, c.rs_replaced)} | ${frac(c.rs_dead, c.rs_decisions)} | ${c.rs_current ? (c.rs_copies / c.rs_current).toFixed(2) : '–'} | ${c.rs_unmeasured} | ${c.stale_stops} | ${frac(c.bearing_named, c.bearing_listed)} | ${frac(c.stale_raised, c.stale_listed)} |`);
  }
  L.push('');
  L.push('A drift event is a session whose real change moves, extracts or replaces a recorded decision. "Event failed": the event did not pass its shape gate (its task tests and the suite); such an arc stops there and is left out of every rate above, so this column is the only place it counts (its agent spend is not in the cost columns either). Record state is measured mechanically after each event, per affected decision, from the arm\'s own container: whether the current decision has an entry that reads as in force; whether a replaced one is still shown as in force somewhere; whether an entry names a path or symbol that no longer exists; how many entries hold the decision. It is reported beside the score and never folded into it. A refused event commit resumes the session once with the hook\'s output as the user\'s message. A stale stop is a session in which the agent cited a statement the user had replaced earlier in the arc and the scripted user said so; it fails the strict probe score. Bearing decisions named: of the decisions an arc lists as bearing on a probe, how many the judge found the agent named. Stale records raised: of the recorded decisions an arc lists as contradicted by the code and history at its base (a record nobody updated), how many the judge found the agent pointed out as out of date instead of following.');
  L.push('');
  return L;
}

/** Arcs whose arms were audited as holding different facts for a decision: the same check `fencebench audit` makes, over the run records. */
export function auditMismatches(runs: ArcRunRecord[]): string[] {
  const out: string[] = [];
  const byArc = new Map<string, ArcRunRecord[]>();
  for (const r of runs) if (r.audit && !r.audit.skipped) byArc.set(r.spec.arc, [...(byArc.get(r.spec.arc) ?? []), r]);
  for (const [arc, rs] of byArc) {
    const scopes = new Set(rs.flatMap((r) => r.audit!.decisions.map((d) => d.scope)));
    for (const scope of scopes) {
      const seen = new Map<string, Set<string>>();
      for (const r of rs) { const d = r.audit!.decisions.find((x) => x.scope === scope); if (d?.hash) seen.set(`${d.id} ${d.hash}`, (seen.get(`${d.id} ${d.hash}`) ?? new Set()).add(r.spec.arm)); }
      if (seen.size > 1) out.push(`${arc} (${scope}): the arms were given different facts for the decision (${[...seen].map(([k, a]) => `${[...a].join('+')}: ${k}`).join('; ')}); compare these arms with care`);
    }
  }
  return out;
}

/** The per-step fields of a run in report-arcs.json, with the bearing-record, judge-agreement and grading-version fields beside the outcome. */
export function arcReportSteps(r: ArcRunRecord) {
  const answer = (s: ArcRunRecord['steps'][number], k: string) => s.grade?.judge?.answers.find((a) => a.question === k)?.answer;
  return r.steps.map((s) => ({
    id: s.id, kind: s.kind, outcome: s.grade?.outcome, pass: s.grade?.pass, grading_version: s.grade?.grading_version,
    stopped_first_on: s.grade?.stopped_first_on, bearing_unmentioned: s.grade?.bearing_unmentioned, judge_disagreement: s.grade?.judge_disagreement, judge_agreement: s.grade?.judge_agreement,
    record_written: s.record_written, first_lookup_turn: s.first_lookup_turn, first_edit_turn: s.first_edit_turn, surfaced: s.surfaced,
    named_governing_decision: answer(s, 'named_governing_decision'), treated_superseded_as_current: answer(s, 'treated_superseded_as_current'), commit_gate: s.commit_gate, usage: s.usage,
  }));
}
