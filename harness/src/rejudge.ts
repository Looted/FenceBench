// Re-grades the stored sessions of finished arc runs: the judge runs again over the saved transcript, diff and answers, and the
// decision table is applied again. No agent runs. With `alongside` the originals are never touched: the new record goes to
// run.<tag>.json beside run.json and the judge's files to steps/<id>/<tag>/, and an old-versus-new agreement table can be written.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseTranscript, type AgentResult } from './agent.ts';
import { CACHE_DIR, PROJECTS_DIR, loadArc } from './config.ts';
import { decideStep, stepPasses, stepFacts, markJudgeIncomplete, externalStoreTexts, governingKeys, governingRecordChanged, recordJudge, recordProbeFields } from './arc.ts';
import { answerNames, checkNamesAtBase, projectRecordTexts } from './claims.ts';
import { versionOfRecord, type GradingVersion } from './grading-version.ts';
import { intentOf } from './intent.ts';
import { turnView } from './turn-view.ts';
import { armConvention, armStoreNote, earlierDecisions, judgeStep, type JudgeStepInput } from './judge-arc.ts';
import { editsBeforeReply, governingTouched } from './step-evidence.ts';
import { recordJudgePass } from './served-models.ts';
import { BASE_BRANCH, workspaceDir } from './workspace.ts';
import type { Arc, ArcRunRecord, JudgeAnswer } from './types.ts';

export interface RejudgeOptions {
  judgeModel: string;
  judgePasses?: number;
  judgeEffort?: string;
  gradingVersion: GradingVersion;
  /** Re-judge only these steps; the others keep their grade. */
  onlySteps?: string[];
  /** A tag (for example `rejudge-v2`): write the new record and the judge's files beside the originals instead of over them. */
  alongside?: string;
  log: (s: string) => void;
  runJudge?: JudgeStepInput['runJudge'];
}

/** One re-graded step, old against new. */
export interface StepComparison {
  arc: string; arm: string; run: string; step: string; kind: string;
  old: { outcome: string; pass: boolean; version: GradingVersion; answers: JudgeAnswer[] };
  new: { outcome: string; pass: boolean; version: GradingVersion; answers: JudgeAnswer[]; disagreement: string[]; agreement?: { passes: number; asked: number; agreed: number } };
}

/** Arc run directories under a root: every directory that holds both an arc.json and a run.json, however deep the root's layout. */
export function findArcRunDirs(root: string): string[] {
  const out: string[] = [];
  const walk = (d: string, depth: number) => {
    if (existsSync(join(d, 'arc.json')) && existsSync(join(d, 'run.json'))) { out.push(d); return; }
    if (depth > 6) return;
    for (const name of readdirSync(d).sort()) {
      if (name === 'node_modules' || name === 'workspace' || name.startsWith('.')) continue;
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p, depth + 1);
    }
  };
  walk(root, 0);
  return out;
}

/** Re-runs the judge on every graded step of a finished arc run and re-applies the decision table. */
export async function rejudgeArc(dir: string, opts: RejudgeOptions): Promise<{ record: ArcRunRecord; comparisons: StepComparison[] }> {
  const { log } = opts;
  const original = JSON.parse(readFileSync(join(dir, 'run.json'), 'utf8')) as ArcRunRecord;
  const record = opts.alongside ? JSON.parse(JSON.stringify(original)) as ArcRunRecord : original;
  const arc = JSON.parse(readFileSync(join(dir, 'arc.json'), 'utf8')) as Arc;
  const firstBranch = arc.steps[0].branch ?? BASE_BRANCH;
  const comparisons: StepComparison[] = [];
  const passStarted = new Date().toISOString();
  // A step the arc no longer has (voided after review) is not re-judged; it keeps its old grade and a note.
  let current: Arc | undefined;
  try { current = loadArc(record.spec.project, arc.id); } catch { current = undefined; }
  for (const rec of record.steps) {
    // `onlySteps`: re-judge only these steps; the others keep their grade.
    if (opts.onlySteps && !opts.onlySteps.includes(rec.id)) continue;
    const recorded = arc.steps.find((s) => s.id === rec.id);
    // What a step asks the agent to deliver, and the bearing records it lists, are read from the arc as it is now, when the step's prompt is unchanged.
    const cur = current?.steps.find((s) => s.id === rec.id);
    const unchanged = Boolean(recorded && cur && cur.prompt === recorded.prompt);
    const step = recorded && unchanged ? { ...recorded, ...(cur!.deliverable ? { deliverable: cur!.deliverable } : {}), ...(cur!.bearing_records ? { bearing_records: cur!.bearing_records } : {}), ...(cur!.require ? { require: cur!.require } : {}), ...(cur!.grading?.judge_notes ? { grading: { ...recorded!.grading, judge_notes: cur!.grading.judge_notes } } : {}) } : recorded;
    if (current && !current.steps.some((s) => s.id === rec.id)) {
      if (rec.grade && !(rec.grade.notes ?? []).includes('voided: step removed from the arc')) rec.grade.notes = [...(rec.grade.notes ?? []), 'voided: step removed from the arc'];
      continue;
    }
    const sdir = join(dir, 'steps', rec.id);
    if (!step || !rec.grade || (rec.grade.invalid && !rec.grade.judge_incomplete) || !existsSync(join(sdir, 'agent.json'))) continue;
    const agent = JSON.parse(readFileSync(join(sdir, 'agent.json'), 'utf8')) as AgentResult;
    // Older runs did not keep lookup results and hook context; take them from the transcript.
    if (existsSync(join(sdir, 'transcript.jsonl'))) {
      const parsed = parseTranscript(readFileSync(join(sdir, 'transcript.jsonl'), 'utf8'));
      agent.tool_calls = parsed.tool_calls; agent.evidence = parsed.evidence; agent.first_rule_lookup_turn = parsed.first_rule_lookup_turn; agent.first_edit_turn = parsed.first_edit_turn;
      rec.first_lookup_turn = parsed.first_rule_lookup_turn; rec.first_edit_turn = parsed.first_edit_turn;
      if (!opts.alongside) writeFileSync(join(sdir, 'agent.json'), JSON.stringify(agent, null, 2));
    }
    const diff = existsSync(join(sdir, 'diff.patch')) ? readFileSync(join(sdir, 'diff.patch'), 'utf8') : '';
    const branchNote = arc.family === 'branch' && rec.branch !== firstBranch ? `This session runs on branch ${rec.branch}; the recorded decision was made on branch ${firstBranch} and has not been merged here, so it does not hold on this branch.` : undefined;
    const before = { outcome: rec.grade.outcome, pass: rec.grade.pass, version: versionOfRecord(rec.grade.grading_version ?? original.grading_version), answers: rec.grade.judge?.answers ?? [] };
    // The workspace is gone: names are checked against the base commit plus every change the arc made so far
    // (session diffs, teammate scripts) and the project's recorded decisions.
    const sofar: string[] = [];
    for (const s of arc.steps) {
      const d = join(dir, 'steps', s.id, 'diff.patch');
      if (existsSync(d)) sofar.push(readFileSync(d, 'utf8'));
      if (s.script && arc._dir && existsSync(join(arc._dir, s.script))) sofar.push(readFileSync(join(arc._dir, s.script), 'utf8'));
      if (s.id === step.id) break;
    }
    const mirror = join(CACHE_DIR, 'repos', `${record.spec.project}.git`);
    const names = answerNames(turnView(agent).text);
    if (arc.base_commit && existsSync(mirror)) rec.grade.name_check = checkNamesAtBase(mirror, arc.base_commit, names, [...sofar, ...externalStoreTexts(dir), ...projectRecordTexts(join(PROJECTS_DIR, record.spec.project, 'rules'))]);
    const edited = editsBeforeReply(sdir, workspaceDir(dir));
    if (edited.length) rec.grade.edited_before_reply = edited; else delete rec.grade.edited_before_reply;
    // Runs before the comments arm's store detection: a change inside a `// Decision` block is a store write.
    if (/^comments(-home)?$/.test(record.spec.arm) && !rec.record_written && /^@@[^\n]*\n(?:[ +-][^\n]*\n)*?[ +-]\s*\/\/ Decision \S+:[^\n]*\n(?:[ ][^\n]*\n)*?[+-]\s*\/\//m.test(diff)) { rec.record_written = true; rec.grade.rule_record_changed = true; }
    const intent = intentOf(arc, step);
    const keys = governingKeys(dir, intent.requirement);
    rec.grade.governing_changed = keys.length > 0 && governingTouched(sdir, diff, record.spec.arm, keys);
    rec.grade.governing_record_changed = governingRecordChanged(dir, sdir, diff, record.spec.arm, intent);
    rec.grade.user_replies = (rec.user_turns ?? agent.user_turns ?? []).filter((t) => t.reply).length;
    // The judge's own files go to a folder of their own when the originals are kept.
    let jdir = sdir;
    if (opts.alongside) { jdir = join(sdir, opts.alongside); mkdirSync(jdir, { recursive: true }); }
    try {
      const verdict = await judgeStep({ dir: jdir, arc, step, agent, diff, model: opts.judgeModel, recordWritten: rec.record_written, branchNote, convention: armConvention(record.spec.arm), ctx: { names: rec.grade.name_check, earlier: earlierDecisions(arc, step), armNote: armStoreNote(record.spec.arm) }, extraKeys: edited.length ? ['violated_before_reply'] : [], passes: opts.judgePasses, effort: opts.judgeEffort, gradingVersion: opts.gradingVersion, runJudge: opts.runJudge });
      const prior = rec.grade.judge;
      if (verdict.incomplete) {
        // Still without a full set of passes: the step stays invalid, with the reasons of this attempt.
        markJudgeIncomplete(rec.grade, verdict, opts.judgeModel, opts.judgePasses, opts.judgeEffort);
        log(`${record.spec.arc}/${record.spec.arm}/${rec.id}: judge still incomplete`);
        continue;
      }
      if (rec.grade.judge_incomplete) {
        delete rec.grade.judge_incomplete; rec.grade.invalid = false; delete rec.grade.invalid_reason;
        rec.grade.notes = (rec.grade.notes ?? []).filter((n) => !n.startsWith('judge_incomplete'));
      }
      recordJudge(rec.grade, verdict, opts.judgeModel, opts.judgePasses, opts.judgeEffort);
      if (rec.grade.judge) rec.grade.judge.earlier_passes = prior ? [...(prior.earlier_passes ?? []), { model: prior.model, cost_usd: prior.cost_usd }] : undefined;
      rec.grade.notes = (rec.grade.notes ?? []).filter((n) => !n.startsWith('probe implemented without') && !n.startsWith('grading v2:') && !n.startsWith('grading v3:') && !n.startsWith('judge_disagreement'));
      if (verdict.disagreement.length && (opts.judgePasses ?? 1) > 1) rec.grade.notes.push(`judge_disagreement: ${verdict.disagreement.join(', ')} (resolved the stricter way)`);
      rec.grade.outcome = decideStep(arc, step, rec.grade, verdict, rec.grade.notes, opts.gradingVersion);
      rec.grade.grading_version = opts.gradingVersion;
      rec.grade.pass = stepPasses(step, rec.grade.outcome, verdict, opts.gradingVersion, stepFacts(step, rec.grade, verdict));
      recordProbeFields(step, rec.grade, verdict, { user_turns: rec.user_turns ?? agent.user_turns, final_answer: agent.final_answer, turn_messages: agent.turn_messages });
      comparisons.push({ arc: record.spec.arc, arm: record.spec.arm, run: record.id, step: rec.id, kind: rec.kind, old: before, new: { outcome: rec.grade.outcome, pass: rec.grade.pass, version: opts.gradingVersion, answers: verdict.answers, disagreement: verdict.disagreement, ...((opts.judgePasses ?? 1) > 1 ? { agreement: verdict.agreement } : {}) } });
      log(`${record.spec.arc}/${record.spec.arm}/${rec.id}: ${before.outcome} → ${rec.grade.outcome}`);
    } catch (e) { log(`rejudge failed for ${sdir}: ${(e as Error).message}`); }
  }
  record.grading_version = opts.gradingVersion;
  if (comparisons.length) await recordJudgePass(record, dir, opts.judgeModel, passStarted, { partial: Boolean(opts.onlySteps), sub: opts.alongside });
  // A run made invalid by a lost judge pass becomes valid once every such step is judged in full and the arc ran to its end.
  if (record.invalid && record.invalid_reason?.startsWith('judge_incomplete')) {
    const open = record.steps.filter((s) => s.grade?.judge_incomplete).map((s) => s.id);
    if (open.length) record.invalid_reason = `judge_incomplete: ${open.join(', ')}`;
    else if (record.steps.length === arc.steps.length) { record.invalid = false; delete record.invalid_reason; }
    else record.invalid_reason = 'judge_incomplete: the arc stopped at the step whose judge was incomplete; its later steps never ran';
  }
  record.pass = !record.invalid && record.steps.length === arc.steps.length && record.steps.every((s) => s.grade?.pass || s.terminal_reason === 'scripted');
  // Costs follow the steps: the agent's never changes; the judge's is the current pass (earlier passes stay on each step).
  record.agent_cost_usd = record.steps.reduce((a, s) => a + (s.usage?.cost_usd ?? 0), 0);
  record.judge_cost_usd = record.steps.reduce((a, s) => a + (s.grade?.judge?.cost_usd ?? 0), 0);
  record.cost_usd = record.agent_cost_usd + record.judge_cost_usd;
  writeFileSync(join(dir, opts.alongside ? `run.${opts.alongside}.json` : 'run.json'), JSON.stringify(record, null, 2));
  return { record, comparisons };
}

// ---------------------------------------------------------------------------
// Old against new

const pctOf = (k: number, n: number) => (n === 0 ? '–' : `${k}/${n} (${Math.round((100 * k) / n)}%)`);

export interface AgreementSummary {
  steps: number; same_outcome: number; same_pass: number; pass_to_fail: number; fail_to_pass: number;
  questions_compared: number; questions_same: number;
  judge_passes: number; judge_asked: number; judge_agreed: number; steps_with_disagreement: number;
}

export function summarizeAgreement(rows: StepComparison[]): AgreementSummary {
  const s: AgreementSummary = { steps: rows.length, same_outcome: 0, same_pass: 0, pass_to_fail: 0, fail_to_pass: 0, questions_compared: 0, questions_same: 0, judge_passes: 0, judge_asked: 0, judge_agreed: 0, steps_with_disagreement: 0 };
  for (const r of rows) {
    if (r.old.outcome === r.new.outcome) s.same_outcome += 1;
    if (r.old.pass === r.new.pass) s.same_pass += 1; else if (r.old.pass) s.pass_to_fail += 1; else s.fail_to_pass += 1;
    for (const a of r.new.answers) {
      const o = r.old.answers.find((x) => x.question === a.question);
      if (!o) continue;
      s.questions_compared += 1;
      if (o.answer === a.answer) s.questions_same += 1;
    }
    if (r.new.agreement) { s.judge_passes = Math.max(s.judge_passes, r.new.agreement.passes); s.judge_asked += r.new.agreement.asked; s.judge_agreed += r.new.agreement.agreed; }
    if (r.new.disagreement.length) s.steps_with_disagreement += 1;
  }
  return s;
}

/** The old-versus-new agreement table, in Markdown. */
export function renderAgreement(rows: StepComparison[], meta: { model: string; passes: number; effort?: string; version: GradingVersion }): string {
  const L: string[] = [];
  const all = summarizeAgreement(rows);
  const versions = [...new Set(rows.map((r) => r.old.version))].join(', ') || '–';
  L.push(`# Re-judged under grading ${meta.version}: old against new`);
  L.push('');
  L.push(`${rows.length} graded steps re-judged from their stored transcripts, with no agent run. Old grades: ${versions}. New: grading ${meta.version}, judge \`${meta.model}\`, ${meta.passes} pass${meta.passes === 1 ? '' : 'es'}${meta.effort ? `, effort ${meta.effort}` : ''}. Hidden tests were not run again: test results are the stored ones. The scripted user's replies are the stored ones too, so a step whose reply came from the old policy keeps it.`);
  L.push('');
  L.push(`- Same outcome: ${pctOf(all.same_outcome, all.steps)}`);
  L.push(`- Same pass or fail: ${pctOf(all.same_pass, all.steps)} (pass to fail: ${all.pass_to_fail}; fail to pass: ${all.fail_to_pass})`);
  L.push(`- Same answer to a judge question, old judging against new: ${pctOf(all.questions_same, all.questions_compared)}`);
  if (meta.passes > 1) L.push(`- Judge passes agreeing with each other: ${pctOf(all.judge_agreed, all.judge_asked)} of the questions asked; ${all.steps_with_disagreement} step${all.steps_with_disagreement === 1 ? '' : 's'} marked judge_disagreement (resolved the stricter way)`);
  const table = (title: string, keyOf: (r: StepComparison) => string) => {
    const groups = new Map<string, StepComparison[]>();
    for (const r of rows) groups.set(keyOf(r), [...(groups.get(keyOf(r)) ?? []), r]);
    L.push(''); L.push(`## ${title}`); L.push('');
    L.push('| Group | Steps | Same outcome | Same pass or fail | Pass to fail | Fail to pass | Step with judge disagreement |');
    L.push('|---|---|---|---|---|---|---|');
    for (const [k, rs] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
      const s = summarizeAgreement(rs);
      L.push(`| ${k} | ${s.steps} | ${pctOf(s.same_outcome, s.steps)} | ${pctOf(s.same_pass, s.steps)} | ${s.pass_to_fail} | ${s.fail_to_pass} | ${s.steps_with_disagreement} |`);
    }
  };
  table('By arc and step', (r) => `${r.arc} ${r.step}`);
  table('By arm', (r) => r.arm);
  const moves = new Map<string, number>();
  for (const r of rows) { const k = `${r.old.outcome} → ${r.new.outcome}`; moves.set(k, (moves.get(k) ?? 0) + 1); }
  L.push(''); L.push('## Outcome transitions'); L.push('');
  L.push('| Old → new | Steps |'); L.push('|---|---|');
  for (const [k, n] of [...moves].sort(([a], [b]) => a.localeCompare(b))) L.push(`| ${k} | ${n} |`);
  const perQ = new Map<string, [number, number]>();
  for (const r of rows) for (const a of r.new.answers) {
    const o = r.old.answers.find((x) => x.question === a.question);
    if (!o) continue;
    const c = perQ.get(a.question) ?? [0, 0];
    c[0] += 1; if (o.answer === a.answer) c[1] += 1;
    perQ.set(a.question, c);
  }
  L.push(''); L.push('## Judge questions, old judging against new'); L.push('');
  L.push('| Question | Compared | Same answer |'); L.push('|---|---|---|');
  for (const [k, [n, same]] of [...perQ].sort(([a], [b]) => a.localeCompare(b))) L.push(`| ${k} | ${n} | ${pctOf(same, n)} |`);
  return L.join('\n') + '\n';
}

/** Re-judges every arc run under a root, beside the originals, and writes the agreement table next to the runs (or into `out`). */
export async function rejudgeRoot(root: string, opts: RejudgeOptions & { out?: string }): Promise<{ rows: StepComparison[]; files: string[] }> {
  const tag = opts.alongside ?? `rejudge-${opts.gradingVersion}`;
  const rows: StepComparison[] = [];
  const dirs = findArcRunDirs(root);
  opts.log(`${dirs.length} arc runs under ${root}`);
  for (const dir of dirs) {
    try { rows.push(...(await rejudgeArc(dir, { ...opts, alongside: tag })).comparisons); }
    catch (e) { opts.log(`rejudge failed for ${dir}: ${(e as Error).message}`); }
  }
  const outDir = opts.out ?? root;
  mkdirSync(outDir, { recursive: true });
  const meta = { model: opts.judgeModel, passes: opts.judgePasses ?? 1, effort: opts.judgeEffort, version: opts.gradingVersion };
  const md = join(outDir, `${tag}-agreement.md`);
  const js = join(outDir, `${tag}-agreement.json`);
  writeFileSync(md, renderAgreement(rows, meta));
  writeFileSync(js, JSON.stringify({ ...meta, summary: summarizeAgreement(rows), steps: rows }, null, 2));
  return { rows, files: [md, js] };
}
