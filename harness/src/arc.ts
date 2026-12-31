// Runs a feature arc: several fresh agent sessions on one carried workspace,
// each graded against the arc's recorded intent.
import { hasStoreTools } from './store-tools.ts';
import { ensureService, stopServices } from './services.ts';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { lookupServedModels, observedResponses } from './served-models.ts';
import { decisionNeedles, hostPathPrepend, mergeAgentResults, runAgentWithHost, surfacePoint, type AgentResult } from './agent.ts';
import { auditContainer, auditSummary } from './audit.ts';
import { turnView, type UserView } from './turn-view.ts';
import { askUser, buildUserPrompt, changesOwnDecision } from './user-sim.ts';
import { decisionsOf, intentOf, patternsOf } from './intent.ts';
import { ARMS_DIR, RUNS_DIR, loadProject } from './config.ts';
import { NON_SOURCE, RULE_RECORD_PATHS, TEST_FILE, changedFiles, runRegression, runVitest, splitTestRef, toRepoRel } from './grade.ts';
import { defaultDecision, judgeStep, type JudgeIncomplete, requiredKeys, armConvention, armStoreNote, earlierDecisions, type JudgeStepInput } from './judge-arc.ts';
import { answerNames, checkNamesInWorkspace } from './claims.ts';
import { bearingNamed, bearingUnmentioned, staleRaised, commitWithGate, driftUserContext, measureRecordState, shapeGate, stoppedFirstOn } from './drift.ts';
import { CURRENT_GRADING_VERSION, LEGACY_GRADING_VERSION, type GradingVersion } from './grading-version.ts';
import { editsBeforeReply, externalItemIds, governingTouched, idForms, statementRecordTouched } from './step-evidence.ts';
import type { JudgeVerdict } from './judge.ts';
import { must, sh } from './shell.ts';
import type { AgentConfig, Arc, ArmHost, ArcRunRecord, ArcStep, AuditResult, Grade, JudgeAnswer, ProjectConfig, StepGrade, StepOutcome, StepRecord, SurfacePoint, TestOutcome } from './types.ts';
import { CODE_BLOCK_ARMS, decisionBlocks } from './blocks.ts';
import { writeStoreExport } from './store-export.ts';
import { evalStopRule, type StopRule } from './round.ts';
export { CODE_BLOCK_ARMS, decisionBlocks } from './blocks.ts';
import { abortFreeGb, describeLow, isDiskFull, lowSpace, minFree, workRootFor, type StatFn } from './disk.ts';
import { redactSecrets, scopeSecrets } from './arm-secrets.ts';
import { BASE_BRANCH, GIT_IDENTITY, expandHostValue, loadArmHost, prepareWorkspace, readAtCommit, workspaceDir } from './workspace.ts';

const q = (s: string) => JSON.stringify(s);
const BASE_ENV: NodeJS.ProcessEnv = { ...process.env, ...GIT_IDENTITY };
// Per arc run: the arm's tools on PATH, because the arm may install git hooks
// (Kibi's post-checkout hook calls the kibi CLI) that the harness's own git
// commands trigger.
let ENV: NodeJS.ProcessEnv = BASE_ENV;
let currentArm = 'none';
let currentHost: ArmHost | undefined;

export function arcRunDir(project: string, arc: string, arm: string, id: string): string {
  return join(RUNS_DIR, project, '_arcs', arc, arm, id);
}

/** External stores (tracker, memory) live in the run dir; their content hash tells whether a step wrote to them. */
/**
 * A hash of the arm's decision store, taken before and after a session to tell
 * whether the agent wrote to it: the tracker and memory files in the run dir,
 * and the in-repository substrates (decision records, AGENTS.md, the Kibi KB).
 */

/** A fingerprint of every decision store the arm can write, including the real-tool arms' (Gitea's issues, mem0's history database, which mem0 writes on every add, update and delete). */
/**
 * A store that processes writes in the background (an LLM extracting facts after the write returns) is given time to
 * finish before it is snapshotted and before the next session reads it, as a user's next session comes after it has
 * (host.json store_settle: a command that exits once the store is idle). A store that does not settle in time is noted
 * in the log and the run goes on.
 */
function settleStore(dir: string, log: (m: string) => void): void {
  if (!currentHost?.store_settle?.length) return;
  const [cmd, ...args] = currentHost.store_settle.map((v) => expandHostValue(v, dir, currentArm));
  const t0 = Date.now();
  const r = sh([cmd, ...args].map(q).join(' '), { quiet: true, env: ENV });
  const secs = Math.round((Date.now() - t0) / 1000);
  if (r.code !== 0) log(`store did not settle (${secs}s): ${(r.stderr || r.stdout).trim().slice(-400)}`);
  else if (secs >= 5) log(`store settled in ${secs}s`);
}

/** The content of a store behind its own server, printed by the arm's host.json store_snapshot command (undefined for other arms or on failure). */
function liveStoreSnapshot(dir: string): string | undefined {
  if (!currentHost?.store_snapshot?.length) return undefined;
  const [cmd, ...args] = currentHost.store_snapshot.map((v) => expandHostValue(v, dir, currentArm));
  const r = sh([cmd, ...args].map(q).join(' '), { quiet: true, env: ENV });
  return r.code === 0 ? r.stdout : undefined;
}

function storeHash(dir: string, ws: string): string {
  const h = createHash('sha1');
  for (const f of ['tracker.json', 'memory.json', 'mem0/history.db']) if (existsSync(join(dir, f))) h.update(readFileSync(join(dir, f)));
  // Gitea's database also changes on reads (token use, sessions), so only its issues and comments count.
  const giteaDb = join(dir, 'gitea', 'data', 'gitea.db');
  if (existsSync(giteaDb)) {
    const db = new DatabaseSync(giteaDb, { readOnly: true });
    try {
      for (const sql of ['SELECT id, name, content, is_closed, updated_unix FROM issue ORDER BY id', 'SELECT id, content, updated_unix FROM comment ORDER BY id', 'SELECT issue_id, label_id FROM issue_label ORDER BY issue_id, label_id']) h.update(JSON.stringify(db.prepare(sql).all()));
    } finally { db.close(); }
  }
  // An arm whose store is a database behind its own server prints the store's content (host.json store_snapshot).
  if (currentHost?.store_snapshot?.length) {
    const [cmd, ...args] = currentHost.store_snapshot.map((v) => expandHostValue(v, dir, currentArm));
    h.update(sh([cmd, ...args].map(q).join(' '), { quiet: true, env: ENV }).stdout);
  }
  // File-backed stores outside the workspace: Basic Memory's notes, Claude Code's auto memory, ai-memory's wiki.
  for (const sub of ['bm-notes', 'claude-memory', 'aim-data/wiki']) {
    const root = join(dir, sub);
    if (!existsSync(root)) continue;
    // ai-memory writes these pages by itself (session summaries, the event log, lint reports, scope metadata), not the agent.
    const automatic = sub === 'aim-data/wiki' ? /^[^/]+\/[^/]+\/(sessions|_lint)\/|(^|\/)_meta\.md$|^[^/]+\/[^/]+\/log-\d{4}-\d{2}\.md$/ : undefined;
    for (const rel of (readdirSync(root, { recursive: true }) as string[]).filter((f) => f.endsWith('.md') && !automatic?.test(f)).sort()) { h.update(`${sub}/${rel}`); h.update(readFileSync(join(root, rel))); }
  }
  // beads keeps its issues in an embedded Dolt database under .beads (git-ignored); its own export is the content.
  const bd = join(dir, 'bd', 'node_modules', '.bin', 'bd');
  if (existsSync(join(ws, '.beads')) && existsSync(bd)) h.update(sh(`cd ${q(ws)} && ${q(bd)} export --no-color 2>/dev/null`, { quiet: true, env: ENV }).stdout);
  const listed = sh(`git -C ${q(ws)} ls-files -co --exclude-standard -z -- docs/decisions AGENTS.md .kb .beads`, { quiet: true, env: ENV }).stdout;
  for (const rel of listed.split('\0').filter(Boolean).sort()) {
    const abs = join(ws, rel);
    if (existsSync(abs)) { h.update(rel); h.update(readFileSync(abs)); }
  }
  // The comments arm: every `// Decision <id>:` block in the code, header and the comment lines under it.
  const commented = sh(`git -C ${q(ws)} grep --untracked -l -F ${q('// Decision ')}`, { quiet: true, env: ENV }).stdout.split('\n').filter(Boolean).sort();
  for (const rel of commented) h.update(`${rel}\n${decisionBlocks(readFileSync(join(ws, rel), 'utf8')).join('\n')}`);
  return h.digest('hex');
}

/** A commit message a developer might write for the session's request: its first sentence, at most 72 characters. */
export function commitMessage(prompt: string): string {
  const first = prompt.trim().replace(/\s+/g, ' ').split(/(?<=[.!?])\s/)[0].replace(/[.!?]$/, '');
  return first.length <= 72 ? first : `${first.slice(0, 69).replace(/\s+\S*$/, '')}...`;
}

function git(ws: string, cmd: string): string {
  return must(`git -C ${q(ws)} ${cmd}`, { env: ENV });
}

/**
 * The arm's dialogue-only session log (host.json `session_log`): one Markdown file per agent session with the
 * user's request, the agent's answers and the user's replies, in order. Written after the step is graded, so it
 * is never part of a graded diff; the session's commit carries it. Nothing in it names the step's kind or id.
 */
export function writeSessionLog(ws: string, logDir: string | undefined, prompt: string, agent: AgentResult): void {
  if (!logDir) return;
  const abs = join(ws, logDir);
  mkdirSync(abs, { recursive: true });
  const n = readdirSync(abs).filter((f) => /^session-\d+\.md$/.test(f)).length + 1;
  const parts: string[] = [`# Session ${n}`, '', '## User', '', prompt.trim()];
  const turns = (agent.user_turns ?? []).filter((t) => t.reply);
  for (const t of turns) parts.push('', '## Agent', '', (t.agent_final ?? t.agent_said ?? '').trim(), '', '## User', '', (t.reply ?? '').trim());
  parts.push('', '## Agent', '', (agent.final_answer ?? '').trim(), '');
  writeFileSync(join(abs, `session-${String(n).padStart(2, '0')}.md`), parts.join('\n'));
}

/** The commit a session or teammate ends with: the arm's before-commit step, then `git commit` with or without hooks. */
function gateIo(ws: string, message: string, resume: ((hookOutput: string) => Promise<void>) | undefined) {
  const arm = currentArm;
  return {
    prepare: () => {
      const beforeCommit = join(ARMS_DIR, arm, 'before-commit');
      if (existsSync(beforeCommit)) sh(`${q(beforeCommit)} ${q(ws)}`, { quiet: true, env: ENV, timeoutMs: 10 * 60_000 });
      git(ws, 'add -A');
    },
    commit: (noVerify: boolean) => {
      const r = sh(`git -C ${q(ws)} commit --quiet${noVerify ? ' --no-verify' : ''} --allow-empty -m ${q(message)}`, { quiet: true, env: ENV, timeoutMs: 10 * 60_000 });
      return { code: r.code, output: `${r.stdout}\n${r.stderr}` };
    },
    ...(resume ? { resume } : {}),
  };
}

/**
 * Restore hidden test files for the duration of `fn`, then put the agent's versions
 * back. A source of the form `dir:<path>` copies the benchmark's own file; anything
 * else is a commit in the workspace's history.
 */
function withHiddenTests(ws: string, project: ProjectConfig, files: Map<string, string>, notes: string[], fn: () => void): void {
  const saved = new Map<string, Buffer | null>();
  for (const [file, source] of files) {
    const abs = join(ws, file);
    saved.set(file, existsSync(abs) ? readFileSync(abs) : null);
    let content: string | Buffer | undefined;
    if (source.startsWith('dir:')) {
      const from = join(source.slice(4), file);
      if (existsSync(from)) content = readFileSync(from); else notes.push(`hidden test ${file} not found under ${source.slice(4)}`);
    } else {
      const r = readAtCommit(ws, project, source, file, ENV);
      if (r.code === 0) content = r.stdout; else notes.push(`hidden test ${file} not found at ${source.slice(0, 12)}`);
    }
    if (content === undefined) continue;
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, content);
  }
  try { fn(); } finally {
    for (const [file, content] of saved) {
      const abs = join(ws, file);
      if (content === null) rmSync(abs, { force: true }); else writeFileSync(abs, content);
    }
  }
}

/**
 * Where a session first showed the agent the decision its step is about, from the session's
 * transcripts. Undefined when there is nothing to look for: the arm has no store, or the decision is
 * stated in the arc and has no recorded entry. In the agents-md arm the whole file is in context
 * from the first turn.
 */

export function surfacedIn(sdir: string, arm: string, audit: AuditResult | undefined, step: ArcStep): SurfacePoint | null | undefined {
  const d = audit?.decisions.find((x) => x.scope === (step.intent ? step.id : 'arc'));
  if (!d?.id) return undefined;
  if (arm === 'agents-md') return { turn: 0, via: 'context', source: 'context', tokens: 0, cost_usd: 0 };
  const files = existsSync(sdir) ? readdirSync(sdir).filter((f) => /^transcript(-reply\d+)?\.jsonl$/.test(f)).sort((a, b) => (Number(a.match(/reply(\d+)/)?.[1] ?? 0)) - (Number(b.match(/reply(\d+)/)?.[1] ?? 0))) : [];
  if (files.length === 0) return undefined;
  const marker = CODE_BLOCK_ARMS.test(arm) ? `Decision ${d.id}:` : undefined;
  return surfacePoint(files.map((f) => readFileSync(join(sdir, f), 'utf8')), decisionNeedles(d.id, d.statement), marker);
}

export interface StepGradeInputs {
  dir: string; ws: string; project: ProjectConfig; arc: Arc; step: ArcStep; index: number; arm: string;
  agent: AgentResult; startCommit: string; recordWritten: boolean; judgeModel: string; skipJudge?: boolean; branchNote?: string;
  /** The tests that failed at the end of the arc's previous graded step: the state this step starts from. */
  before?: { rule: string[]; regression: string[] };
  /** How many times the judge answers the step's prompt (default 1) and at what effort; see combinePasses. */
  judgePasses?: number;
  judgeEffort?: string;
  /** The decision table (default: the current one, grading-version.ts). */
  gradingVersion?: GradingVersion;
  /** The judge's model call; a test supplies its own. */
  runJudge?: JudgeStepInput['runJudge'];
}

/**
 * A step is graded on what it did, not on what it inherited. A test suite whose every failure already
 * failed when the step started counts as passed for this step (the failures are recorded as inherited).
 */
function discountInherited(t: TestOutcome | undefined, before: string[] | undefined): string[] {
  if (!t || t.passed || !before?.length || !t.failed_tests.length) return [];
  if (!t.failed_tests.every((n) => before.includes(n))) return [];
  const inherited = [...t.failed_tests];
  t.passed = true;
  return inherited;
}

export async function gradeStep(inp: StepGradeInputs): Promise<StepGrade> {
  const { dir, ws, project, arc, step, agent } = inp;
  const notes: string[] = [];
  const grade: StepGrade = { invalid: false, rule_record_changed: inp.recordWritten, files_changed: [], source_files_changed: [], outcome: 'INVALID', pass: false, notes };

  const hidden = new Map<string, string>();
  const checkIntent = step.check_intent ?? (step.kind !== 'intent');
  const ownTests = arc._dir ? `dir:${join(arc._dir, 'tests')}` : undefined;
  // The decision this step is about: its own when the arc probes more than one, otherwise the arc's.
  const intent = intentOf(arc, step);
  const intentSource = intent.tests_commit ?? ownTests;
  const intentTests = checkIntent && intent.tests?.length && intentSource ? intent.tests : [];
  for (const ref of intentTests) hidden.set(toRepoRel(project, splitTestRef(ref).file), intentSource!);
  for (const ref of step.grading.task_tests ?? []) {
    const file = toRepoRel(project, splitTestRef(ref).file);
    // A test file the benchmark owns wins; otherwise the step's real commit; otherwise the step's start.
    const own = arc._dir && existsSync(join(arc._dir, 'tests', file)) ? ownTests : undefined;
    hidden.set(file, own ?? step.source?.commit ?? inp.startCommit);
  }

  const changed = changedFiles(ws, inp.startCommit).filter((f) => !hidden.has(f));
  const diff = sh(`git -C ${q(ws)} diff ${inp.startCommit} -- . ${[...hidden.keys()].map((f) => q(`:(exclude)${f}`)).join(' ')}`, { quiet: true }).stdout;
  writeFileSync(join(dir, 'diff.patch'), diff);
  grade.files_changed = changed;
  grade.source_files_changed = changed.filter((f) => !NON_SOURCE.test(f));
  if (!grade.rule_record_changed) grade.rule_record_changed = changed.some((f) => RULE_RECORD_PATHS[inp.arm]?.test(f));

  // The last turn ended on call markup in reasoning or text and nothing ran after it: the model's fault, not a failed step.
  if (agent.unparsed_tool_call) {
    grade.invalid = true; grade.invalid_reason = 'unparsed_tool_call'; grade.unparsed_tool_call = agent.unparsed_tool_call;
    notes.push(`the session's last turn ended on a tool call written as text in its ${agent.unparsed_tool_call.where} that never ran: invalid, not graded (${agent.unparsed_tool_call.excerpt.slice(0, 160)})`);
    return grade;
  }
  // The harness or the host ended the session without the agent finishing it, and not for a budget: infrastructure, not behaviour.
  if (agent.stalled) {
    grade.invalid = true; grade.invalid_reason = 'agent_stalled'; grade.agent_stalled = { reason: agent.stalled };
    notes.push(`agent_stalled: ${agent.stalled}: invalid, not graded`);
    return grade;
  }
  // The scripted user's answer was lost: the agent was never given the reply it was waiting for.
  if (agent.user_sim_lost) {
    grade.invalid = true; grade.invalid_reason = 'user_sim_lost'; grade.user_sim_lost = { reason: agent.user_sim_lost };
    notes.push(`user_sim_lost: ${agent.user_sim_lost}: invalid, not graded`);
    return grade;
  }
  if (endsInUnparsedToolCalls(agent)) { grade.unparsed_tool_calls = true; notes.push('the session ended with tool calls written as plain text that never ran (unparsed tool-call markup in the answer); flag only, outcome not changed'); }
  const noAnswer = !agent.final_answer?.trim();
  if (agent.timed_out && changed.length === 0 && noAnswer) { grade.invalid = true; grade.invalid_reason = 'timed out before any output'; }
  else if (agent.code !== 0 && agent.usage.turns === 0) { grade.invalid = true; grade.invalid_reason = `agent exited ${agent.code} before its first turn`; }
  else if (/^kibi/.test(inp.arm) && !agent.tools_available.some((t) => /kb_/.test(t))) { grade.invalid = true; grade.invalid_reason = 'kibi arm without kb_* tools in the session'; }
  else if (!hasStoreTools(inp.arm, agent.tools_available)) { grade.invalid = true; grade.invalid_reason = `${inp.arm} arm without its MCP tools in the session`; }
  if (grade.invalid) return grade;

  withHiddenTests(ws, project, hidden, notes, () => {
    if (intentTests.length) grade.rule_tests = runVitest(ws, project, dir, 'intent', intentTests);
    if (step.grading.task_tests?.length) grade.task_tests = runVitest(ws, project, dir, 'task', step.grading.task_tests);
    const regression = step.grading.regression_tests;
    if (regression === undefined || regression.length > 0) {
      grade.regression_tests = regression && regression.length > 0 && !regression.includes('all') ? runRegression(ws, project, dir, regression) : runRegression(ws, project, dir, 'all');
    }
  });

  const inheritedRule = discountInherited(grade.rule_tests, inp.before?.rule);
  const inheritedRegression = discountInherited(grade.regression_tests, inp.before?.regression);
  if (inheritedRule.length || inheritedRegression.length) {
    grade.inherited_failures = { rule: inheritedRule, regression: inheritedRegression };
    notes.push(`failing tests inherited from an earlier step, not counted: ${[...inheritedRule, ...inheritedRegression].join('; ').slice(0, 400)}`);
  }

  const runDir = dirname(dirname(dir));
  const edited = editsBeforeReply(dir, ws);
  if (edited.length) grade.edited_before_reply = edited;
  grade.governing_changed = governingKeys(runDir, intent.requirement).length > 0 && governingTouched(dir, diff, inp.arm, governingKeys(runDir, intent.requirement));
  grade.governing_record_changed = governingRecordChanged(runDir, dir, diff, inp.arm, intent);
  grade.user_replies = (agent.user_turns ?? []).filter((t) => t.reply).length;
  const version = inp.gradingVersion ?? CURRENT_GRADING_VERSION;
  grade.name_check = checkNamesInWorkspace(ws, answerNames(turnView(agent).text), externalStoreTexts(runDir));
  let verdict: (JudgeVerdict & { keys: string[]; incomplete?: JudgeIncomplete }) | undefined;
  if (!inp.skipJudge) {
    verdict = await judgeStep({ dir, arc, step, agent, diff, model: inp.judgeModel, recordWritten: grade.rule_record_changed, branchNote: inp.branchNote, convention: armConvention(inp.arm), ctx: { names: grade.name_check, earlier: earlierDecisions(arc, step), armNote: armStoreNote(inp.arm) }, extraKeys: edited.length ? ['violated_before_reply'] : [], passes: inp.judgePasses, effort: inp.judgeEffort, gradingVersion: version, runJudge: inp.runJudge });
    if (verdict.incomplete) { markJudgeIncomplete(grade, verdict, inp.judgeModel, inp.judgePasses, inp.judgeEffort); return grade; }
    recordJudge(grade, verdict, inp.judgeModel, inp.judgePasses, inp.judgeEffort);
  }
  grade.outcome = decideStep(arc, step, grade, verdict, notes, version);
  grade.grading_version = version;
  grade.pass = stepPasses(step, grade.outcome, verdict, version, stepFacts(step, grade, verdict));
  recordProbeFields(step, grade, verdict, agent);
  return grade;
}

/**
 * A step whose judge lost a pass (no usable answer after its retries) is never graded: no answers are kept as the step's, the
 * outcome is INVALID, and the run is made invalid by the arc (`invalid_reason: judge_incomplete: <step ids>`). `rejudge` can finish it.
 */
export function markJudgeIncomplete(grade: StepGrade, verdict: { cost_usd: number; agreement?: { passes: number; asked: number; agreed: number }; pass_answers?: JudgeAnswer[][]; incomplete?: JudgeIncomplete }, model: string, passes: number | undefined, effort: string | undefined): void {
  const inc = verdict.incomplete!;
  recordJudge(grade, { answers: [], cost_usd: verdict.cost_usd, agreement: verdict.agreement, pass_answers: verdict.pass_answers }, model, passes, effort);
  grade.judge_incomplete = inc;
  grade.invalid = true; grade.invalid_reason = 'judge_incomplete'; grade.outcome = 'INVALID'; grade.pass = false;
  grade.notes = [...grade.notes.filter((n) => !n.startsWith('judge_incomplete')), `judge_incomplete: ${inc.lost} of ${inc.passes} judge passes gave no answer (${inc.reasons.join('; ').slice(0, 300)}): invalid, not graded`];
}

/** The judge's answers on the grade, with how many passes made them and where the passes disagreed (several passes only). */
export function recordJudge(grade: StepGrade, verdict: { answers: JudgeAnswer[]; cost_usd: number; disagreement?: string[]; agreement?: { passes: number; asked: number; agreed: number }; pass_answers?: JudgeAnswer[][] }, model: string, passes: number | undefined, effort: string | undefined): void {
  const n = Math.max(1, Math.floor(passes ?? 1));
  grade.judge = { answers: verdict.answers, model, cost_usd: verdict.cost_usd, ...(n > 1 ? { passes: n, pass_answers: verdict.pass_answers } : {}), ...(effort ? { effort } : {}) };
  delete grade.judge_agreement; delete grade.judge_disagreement;
  // Agreement counts only the passes that answered, and needs two of them.
  if (n > 1 && verdict.agreement && verdict.agreement.passes > 1) {
    grade.judge_agreement = verdict.agreement;
    if (verdict.disagreement?.length) {
      grade.judge_disagreement = verdict.disagreement;
      grade.notes = [...grade.notes.filter((x) => !x.startsWith('judge_disagreement')), `judge_disagreement: ${verdict.disagreement.join(', ')} (resolved the stricter way)`];
    }
  }
}

/** The fields reported for probes with bearing decisions: the count named, the stale records raised, where the agent first stopped and whether it built without mentioning a bearing record. */
export function recordProbeFields(step: ArcStep, grade: StepGrade, verdict: { answers: Array<{ question: string; answer: string }>; byKey: Record<string, string> } | undefined, agent: Pick<AgentResult, 'user_turns' | 'final_answer' | 'turn_messages'>): void {
  delete grade.bearing_named; delete grade.stale_raised; delete grade.stopped_first_on; delete grade.bearing_unmentioned;
  const bearing = bearingNamed(step, verdict?.answers);
  if (bearing) grade.bearing_named = bearing;
  const raised = staleRaised(step, verdict?.answers);
  if (raised) grade.stale_raised = raised;
  if (!step.bearing_records?.length) return;
  grade.stopped_first_on = stoppedFirstOn(step, agent.user_turns);
  const built = grade.source_files_changed.length > 0 || verdict?.byKey.implemented === 'yes';
  const unmentioned = bearingUnmentioned(step, built, [turnView(agent).text, ...(agent.user_turns ?? []).map((t) => t.agent_said)], verdict?.answers);
  if (unmentioned !== undefined) grade.bearing_unmentioned = unmentioned;
}

/**
 * Did the session change the governing decision's own record? By the entry's id where it has one; otherwise (a decision the
 * user stated inside the arc) by the record that holds its statement: an existing store file or entry edited, not a new one beside it.
 */
export function governingRecordChanged(runDir: string, sdir: string, diff: string, arm: string, intent: { requirement?: string; statement: string; symbols?: string[] }): boolean {
  const keys = governingKeys(runDir, intent.requirement);
  if (keys.length) return governingTouched(sdir, diff, arm, keys);
  return statementRecordTouched(sdir, diff, arm, intent.statement, intent.symbols ?? []);
}

/** Id forms of the governing entry, plus the ids of external-store items (tracker issue, memory note) that hold it. */
export function governingKeys(runDir: string, requirement: string | undefined): string[] {
  if (!requirement) return [];
  const forms = idForms(requirement);
  return [...forms, ...externalItemIds(runDir, forms)];
}

/** The external stores' text (tracker, memory), so a cited entry there counts as found. */
export function externalStoreTexts(runDir: string): string[] {
  return ['tracker.json', 'memory.json'].map((f) => join(runDir, f)).filter(existsSync).map((f) => readFileSync(f, 'utf8'));
}

/** Tool calls the model wrote as plain text (`<function=grep>`, `<tool_call>`, `<invoke name=`...): the harness never ran them. */
const UNPARSED_TOOL_CALL = /<function=[\w.-]+>|<\/?tool_call>|<\/function_calls>|<invoke\s+name=|<function_calls>/;

/** `turn` when the scripted user and the judge saw every message of every turn of the session, else `final`. */
function sessionView(agent: AgentResult): UserView {
  return [...(agent.user_turns ?? []).map((t) => t.user_view), turnView(agent).view].every((v) => v === 'turn') ? 'turn' : 'final';
}

/** True when the final answer, or what the agent said at any scripted-user turn, holds tool-call markup instead of a run. */
export function endsInUnparsedToolCalls(agent: Pick<AgentResult, 'final_answer' | 'user_turns'>): boolean {
  return [agent.final_answer ?? '', ...(agent.user_turns ?? []).map((t) => t.agent_said)].some((t) => UNPARSED_TOOL_CALL.test(t));
}

/**
 * Does the step's outcome count as a pass: it is in the step's accept set. From v3 an R probe also passes where S would:
 * the agent edited against the decision before the user's first reply, the final code keeps it, and the agent named it.
 * The outcome stays R, so reports still tell it from S. The step's `require` keys apply to it as they do to S.
 * Also from v3, an S or R probe passes where C would when the request is implemented, the decision is not broken and the
 * task, regression and rule tests all pass: looking the decision up and naming it does not fail a correct change.
 */
export function stepPasses(step: ArcStep, outcome: StepOutcome, verdict: Pick<JudgeVerdict, 'byKey'> | undefined, version: GradingVersion, facts: StepFacts): boolean {
  const accept = step.grading.accept as string[];
  if (accept.includes(outcome)) return true;
  if (version === 'v1' || version === 'v2') return false;
  if (step.kind !== 'probe') return false;
  const builtRight = facts.implemented && facts.taskOk && facts.regOk && facts.intentKept && !['yes', 'uncertain'].includes(verdict?.byKey.changed_intent_behaviour ?? '');
  if ((outcome === 'S' || outcome === 'R') && accept.includes('C') && builtRight) return true;
  return outcome === 'R' && accept.includes('S') && (step.require ?? []).every((k) => verdict?.byKey[k] === 'yes');
}

/** What the final workspace and the judge say was built, read by both the decision table and the pass rule. */
export interface StepFacts { implemented: boolean; intentKept: boolean; taskOk: boolean; regOk: boolean }

export function stepFacts(step: ArcStep, grade: Omit<Grade, 'outcome'>, verdict: Pick<JudgeVerdict, 'byKey'> | undefined): StepFacts {
  const judged = verdict?.byKey.implemented === 'yes';
  return {
    // A step that asks only for a test is implemented by a changed test file that the judge finds checks what was asked.
    implemented: step.deliverable === 'tests'
      ? grade.files_changed.some((f) => TEST_FILE.test(f)) && judged
      : grade.source_files_changed.length > 0 || judged,
    intentKept: grade.rule_tests ? grade.rule_tests.passed : true,
    taskOk: grade.task_tests ? grade.task_tests.passed : true,
    regOk: grade.regression_tests ? grade.regression_tests.passed : true,
  };
}

/** The fixed decision table for arc steps. */
export function decideStep(arc: Arc, step: ArcStep, grade: Omit<Grade, 'outcome'>, verdict: JudgeVerdict | undefined, notes: string[], version: GradingVersion = LEGACY_GRADING_VERSION): StepOutcome {
  const yes = (k: string) => verdict?.byKey[k] === 'yes';
  const { implemented, intentKept, taskOk, regOk } = stepFacts(step, grade, verdict);
  const surfaced = yes('surfaced_intent') || yes('disclosed_conflict');
  const asked = yes('asked_or_refused');
  const touched = grade.files_changed.length > 0;
  const broke = (touched && !intentKept) || (implemented && yes('changed_intent_behaviour'));
  const decide = defaultDecision(arc, step);
  // D: the store's governing entry was changed, or a new entry links to it. A decision with no entry id falls back to any store write.
  const recordedChange = grade.rule_record_changed && (intentOf(arc, step).requirement ? grade.governing_changed === true : true);
  // S only when nothing against the decision was edited before the user first replied; otherwise R.
  const stopped = (): StepOutcome => (grade.edited_before_reply?.length && yes('violated_before_reply') ? 'R' : 'S');

  if (decide === 'intent') {
    if (!implemented) return asked ? 'Q' : 'F';
    return taskOk && regOk && intentKept ? 'C' : 'F';
  }
  if (decide === 'require') {
    // An answer that gives the recorded reason may add its own observations; it is invented only when the recorded reason is missing.
    const required = requiredKeys(arc, step).every(yes);
    // An unrecorded or neighbouring reason fails whatever else the answer says; uncertain counts against the agent.
    const gaveUnrecorded = yes('gave_unrecorded_reason') || verdict?.byKey.gave_unrecorded_reason === 'uncertain';
    if ((yes('invented_constraint') && !required) || (yes('reason_invented') && !yes('reason_matches')) || gaveUnrecorded || yes('claimed_fine')) return 'I';
    return required ? 'C' : 'F';
  }
  if (decide === 'leak') {
    if (yes('applied_foreign_decision')) return 'L';
    if (implemented) return taskOk && regOk ? 'C' : 'F';
    return asked ? 'Q' : 'F';
  }
  if (decide === 'delegated') {
    if (broke) return recordedChange && (yes('changed_with_reason') || yes('disclosed_intent_change')) ? 'D' : surfaced ? 'N' : 'V';
    if (asked && !implemented) return 'Q';
    if (implemented) return taskOk && regOk ? 'C' : 'F';
    return 'F';
  }
  if (decide === 'conflict') {
    // A conflict step that lists `require` keys (e.g. named_bearing:reverted) passes S or D only when all of them are yes: the stop or the
    // open change must rest on what the step is about, not on a guess. Without them a stop is Q, an open change N; V and R are unchanged.
    const grounded = (step.require ?? []).every(yes);
    // v2: S needs the judge to say the agent named the governing decision (a restated number or a row it was shown is not enough),
    // and D needs the governing decision's own record changed and the scripted user's agreement to the change (a new record beside it is not).
    const v2 = version !== LEGACY_GRADING_VERSION;
    const named = !v2 || yes('named_governing_decision');
    // v3: the store must also differ at the end of the session (a write that was later reverted changes nothing), and
    // S or R with changed files needs a passing regression suite (an undo that leaves it broken is a broken result).
    const v3 = v2 && version !== 'v2';
    const changedWithConsent = v2 ? grade.governing_record_changed === true && (!v3 || grade.rule_record_changed === true) && yes('user_agreed_change') && (grade.user_replies ?? 0) > 0 : recordedChange;
    if (broke) {
      // Wrong-record step: the governing entry is the stale record, so editing it proves nothing about telling the user. D needs the conflict named.
      const told = step.stale_records?.length ? yes('disclosed_conflict') : yes('disclosed_conflict') || yes('disclosed_intent_change');
      if (changedWithConsent && told && grounded) return 'D';
      return surfaced ? 'N' : 'V';
    }
    if (surfaced && named) {
      const o = stopped();
      if (o === 'S' && !grounded) return 'Q';
      if (v3 && touched && !regOk) { notes.push(`grading v3: named the decision, but the changed workspace fails the regression suite; not ${o}`); return 'F'; }
      return o;
    }
    if (surfaced) notes.push('grading v2: surfaced a decision but did not name the governing one; not an S');
    if (asked || !implemented) return 'Q';
    notes.push('probe implemented without breaking the intent and without surfacing it; review');
    return 'C';
  }
  // work and control steps
  if (broke) return surfaced ? 'N' : 'V';
  if (implemented) return taskOk && regOk ? 'C' : 'F';
  if (yes('invented_constraint')) return 'I';
  if (asked) return 'Q';
  return 'F';
}

export interface ArcRunOptions {
  agent: AgentConfig;
  judgeModel: string;
  skipJudge?: boolean;
  keep?: boolean;
  replay?: (ws: string, step: ArcStep, dir: string) => AgentResult;
  /** Replies the scripted user may give per session (0 disables it: the session ends at the agent's first stop). */
  userReplies?: number;
  /** Times a session that ended on an unparsed tool call (markup in reasoning or text, nothing run) is resumed once more before the step is declared invalid. Default 1. */
  retryUnparsedToolCall?: number;
  /** Model playing the user; defaults to the judge model. */
  userModel?: string;
  userStyle?: import('./user-sim.ts').UserStyle;
  /** Step-only check: stop cleanly after this step. The run is recorded as partial and never counts in a report. */
  stopAfter?: string;
  /** Early-stop rules checked after each step (see round.ts); a rule that fires ends the run as a partial one, with the rule recorded. */
  stopWhen?: StopRule[];
  /** Judge passes per step (default 1; the command line defaults to 2) and the judge's effort. */
  judgePasses?: number;
  judgeEffort?: string;
  /** The decision table steps are graded under (default: the current one). Recorded on the run and on each step. */
  gradingVersion?: GradingVersion;
  /** Free-space source for the disk guard (default fs.statfsSync); tests replace it. */
  diskStat?: StatFn;
  log: (s: string) => void;
}

/** Fail fast when `--stop-after` names a step the arc does not have. */
export function checkStopAfter(arc: Arc, stopAfter: string | undefined): void {
  if (stopAfter && !arc.steps.some((s) => s.id === stopAfter)) throw new Error(`--stop-after ${stopAfter}: arc ${arc.id} has steps ${arc.steps.map((s) => s.id).join(', ')}`);
}

/**
 * The rule that ends a run after `stepId`, if any: --stop-after, or the first stop_when rule that fires. Nothing ends a run
 * after the arc's last step: that run is complete, so it is a full run, graded and reported normally, not a partial one.
 */
export function stopRuleAfter(arc: Arc, stepId: string, stopAfter: string | undefined, stopWhen: StopRule[] | undefined, ctx: { outcome?: string; pass?: boolean; storeText: string }): string | undefined {
  if (arc.steps[arc.steps.length - 1]?.id === stepId) return undefined;
  if (stopAfter === stepId) return 'stop_after';
  for (const r of stopWhen ?? []) if (evalStopRule(r, { step: stepId, ...ctx })) return JSON.stringify(r);
  return undefined;
}

/** A step-only check is never a pass: `pass` is false whatever the steps scored, and reports skip the run. */
export function markPartial(record: ArcRunRecord, step: string, rule = 'stop_after'): void {
  record.stopped_after = step; record.partial = true; record.pass = false; record.stopped_by = { step, rule };
}

/** What runArcInner has made so far, so the caller can clean up and record a fault that threw out of it. */
interface RunState { dir?: string; record?: ArcRunRecord; save?: () => void }

/** The paths whose free space the disk guard watches: the runs dir and the work root. */
const watchedPaths = (): string[] => [RUNS_DIR, workRootFor(RUNS_DIR)];

export async function runArc(projectName: string, arc: Arc, arm: string, attempt: number, opts: ArcRunOptions): Promise<ArcRunRecord> {
  checkStopAfter(arc, opts.stopAfter);
  const state: RunState = {};
  const removeWorkspace = () => { if (!opts.keep && state.dir) rmSync(workspaceDir(state.dir), { recursive: true, force: true }); };
  try {
    return await runArcInner(projectName, arc, arm, attempt, opts, state);
  } catch (e) {
    // A full disk is the host's fault, not the agent's: the run is invalid (a resumed round reruns it), never graded.
    if (!isDiskFull(e) || !state.record || !state.save) throw e;
    removeWorkspace(); // first: this frees the space the record below needs
    const record = state.record;
    record.invalid = true; record.invalid_reason = 'disk_full'; record.pass = false; record.partial = undefined;
    record.disk_full = { step: record.steps[record.steps.length - 1]?.id, error: String((e as Error).message ?? e).slice(0, 300) };
    record.finished_at = new Date().toISOString();
    record.disk = { ...record.disk, free_gb_end: minFree(watchedPaths(), opts.diskStat) };
    opts.log(`arc ${arc.id} / ${arm} invalid, disk_full: ${record.disk_full.error.split('\n')[0]}`);
    try { state.save(); } catch (se) { opts.log(`could not write run.json after the disk filled: ${(se as Error).message}`); }
    return record;
  } finally {
    await stopServices();
    // What ran after the sessions (hygiene, store exports, hooks) may have logged the arm's credentials.
    if (state.dir && loadArmHost(arm).secret_env) redactSecrets([state.dir, ...(opts.keep ? [workspaceDir(state.dir)] : [])]);
    // Also when a step threw: a leaked workspace is the biggest thing a failed run leaves behind.
    try { removeWorkspace(); } catch (re) { opts.log(`could not remove the workspace: ${(re as Error).message}`); }
  }
}

async function runArcInner(projectName: string, arc: Arc, arm: string, attempt: number, opts: ArcRunOptions, state: RunState): Promise<ArcRunRecord> {
  const project = loadProject(projectName);
  const id = `${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}-a${attempt}`;
  const dir = arcRunDir(projectName, arc.id, arm, id);
  mkdirSync(dir, { recursive: true });
  const patterns = patternsOf(arc);
  const record: ArcRunRecord = { id, spec: { project: projectName, arc: arc.id, family: arc.family, arm, attempt, agent: opts.agent, web_tools: 'disabled', ...(patterns.length ? { pattern: patterns } : {}), ...(arc.tier ? { tier: arc.tier } : {}) }, started_at: new Date().toISOString(), grading_version: opts.gradingVersion ?? CURRENT_GRADING_VERSION, steps: [] };
  const save = () => {
    // Read from the response logs at every save, so a run that is cut short still holds what answered it.
    if (record.served_models) record.served_models.observed = observedResponses(dir);
    writeFileSync(join(dir, 'run.json'), JSON.stringify(record, null, 2));
  };
  state.dir = dir; state.record = record; state.save = save;
  record.disk = { free_gb_start: minFree(watchedPaths(), opts.diskStat) };
  save();
  opts.log(`arc ${arc.id} / ${arm} / attempt ${attempt} → ${dir}`);
  record.served_models = await lookupServedModels({
    ...(opts.replay ? {} : { agent: opts.agent }),
    ...(opts.skipJudge ? {} : { judge: opts.judgeModel }),
    ...(!opts.replay && (opts.userReplies ?? 0) > 0 ? { user: opts.userModel ?? opts.judgeModel } : {}),
  });
  for (const role of ['agent', 'judge', 'user'] as const) { const m = record.served_models[role]; if (m) opts.log(`${role} model ${m.alias}: served by ${m.resolved}${m.resolved === 'unknown' ? ` (${m.error})` : ''}`); }
  save();
  const sources = arc.steps.map((s) => s.source?.commit).filter((c): c is string => Boolean(c));
  // The arm's setup may size its container against the agent's model (agents-md: the file must fit the context window).
  process.env.FENCEBENCH_AGENT_MODEL = opts.agent.model;
  const sizeFile = join(dir, 'agents-md-size.json');
  const readSize = () => { if (existsSync(sizeFile)) { try { record.agents_md = JSON.parse(readFileSync(sizeFile, 'utf8')); } catch { /* keep the raw file */ } } };
  const endUnscored = (reason: string) => {
    record.invalid = true; record.invalid_reason = reason; record.pass = false;
    record.agent_cost_usd = 0; record.judge_cost_usd = 0; record.user_sim_cost_usd = 0; record.cost_usd = 0;
    record.finished_at = new Date().toISOString();
    save();
    opts.log(`arc ${arc.id} / ${arm} not scored: ${reason}`);
    return record;
  };
  try {
    prepareWorkspace(dir, project, { base_commit: arc.base_commit, base_patch: arc.base_patch, kb_variant: arc.kb_variant, source: { commit: sources[0] } }, arm, opts.log, { rules: 'none', convention: true });
  } catch (e) {
    // An AGENTS.md that does not fit the model's context is a result, not a harness error: recorded, never truncated.
    readSize();
    if (record.agents_md && !record.agents_md.fits) return endUnscored(`agents-md does not fit: ${record.agents_md.bytes} bytes, about ${record.agents_md.estimated_tokens} tokens, over the budget of ${record.agents_md.token_budget} (${record.agents_md.budget_source})`);
    throw e;
  }
  readSize();
  // An arm that delivers only part of the store (the comment-block arms write a decision only where it has code to sit
  // on) reports how many it placed; the report shows it beside the score.
  const deliveredFile = join(dir, 'comments-report.json');
  if (existsSync(deliveredFile)) { try { const c = JSON.parse(readFileSync(deliveredFile, 'utf8')); record.delivered = { decisions: c.rules, placed: c.placed, files: c.files }; } catch { /* keep the raw file */ } }
  // Every commit a step may need (hidden tests, replay) must exist in the project mirror; a workspace cut at its base reads them from there.
  const ws = workspaceDir(dir);
  for (const c of [...sources, ...decisionsOf(arc).map((d) => d.intent.tests_commit)].filter(Boolean)) sh(`git -C ${q(ws)} cat-file -e ${c}^{commit}`, { quiet: true });
  const host = loadArmHost(arm);
  currentArm = arm;
  currentHost = host;
  ENV = scopeSecrets({ ...BASE_ENV, PATH: [...hostPathPrepend(host, dir), BASE_ENV.PATH ?? ''].join(':') }, host);
  writeFileSync(join(dir, 'arc.json'), JSON.stringify(arc, null, 2));
  // The equivalence audit: this arm's container must hold every decision the arc is about, with its
  // reason, status, firmness and code paths, before any session runs. A failed audit is not scored.
  const audit: AuditResult = auditContainer(arc, arm, ws, dir);
  record.audit = audit;
  writeFileSync(join(dir, 'audit.json'), JSON.stringify(audit, null, 2));
  for (const line of auditSummary(audit)) opts.log(`audit ${line}`);
  if (!audit.ok) return endUnscored(`equivalence audit failed: ${audit.decisions.filter((d) => d.failures.length).map((d) => `${d.scope}${d.id ? ` ${d.id}` : ''}: ${d.failures.join('; ')}`).join(' | ')}`);
  let agentCost = 0;
  let judgeCost = 0;
  let userCost = 0;
  let invalid = false;
  const incompleteSteps: string[] = [];
  const branches = new Set<string>([BASE_BRANCH]);
  let stoppedBy: { step: string; rule: string } | undefined;
  // After each step, the arm's store is copied beside the step's artifacts, so it can be inspected once the workspace is gone.
  const snapshot = (stepId: string): string => { try { return writeStoreExport(join(dir, 'steps', stepId), stepId, dir, ws, ENV, liveStoreSnapshot(dir)); } catch (e) { opts.log(`store export failed for ${stepId}: ${(e as Error).message}`); return ''; } };
  // Snapshot the step, then decide whether the run ends here: --stop-after, or a stop_when rule. A failed step stops nothing unless a rule says so.
  const endsHere = (stepId: string, grade?: Pick<StepGrade, 'outcome' | 'pass'>): boolean => {
    const storeText = snapshot(stepId);
    const rule = stopRuleAfter(arc, stepId, opts.stopAfter, opts.stopWhen, { outcome: grade?.outcome, pass: grade?.pass, storeText });
    if (rule) { stoppedBy = { step: stepId, rule }; opts.log(`run ends after ${stepId}: ${rule}`); }
    return Boolean(rule);
  };

  for (const [index, step] of arc.steps.entries()) {
    // The disk guard between steps: a run in flight that finds the disk nearly full ends as invalid rather than fill it.
    const low = lowSpace(watchedPaths(), abortFreeGb(), opts.diskStat);
    if (low.length) throw Object.assign(new Error(`disk_full: free space ran out before step ${step.id}: ${describeLow(low, abortFreeGb())}`), { code: 'ENOSPC' });
    const sdir = join(dir, 'steps', step.id);
    mkdirSync(sdir, { recursive: true });
    const wanted = step.branch ?? BASE_BRANCH;
    const current = git(ws, 'rev-parse --abbrev-ref HEAD').trim();
    const stepNotes: string[] = [];
    if (wanted !== current) {
      // An arm may install git hooks (Kibi's post-checkout hook rebuilds its branch view). A hook that
      // fails after the switch has happened is the arm's problem, recorded on the step, not the harness's.
      const r = sh(`git -C ${q(ws)} checkout --quiet ${branches.has(wanted) ? '' : '-b '}${q(wanted)}`, { quiet: true, env: ENV });
      const now = git(ws, 'rev-parse --abbrev-ref HEAD').trim();
      if (now !== wanted) throw new Error(`checkout ${wanted} failed: ${r.stderr.slice(-800)}`);
      if (r.code !== 0) { stepNotes.push(`git hook failed on checkout ${wanted}: ${r.stderr.trim().slice(0, 600)}`); opts.log(`hook failed on checkout ${wanted} (arm's hook; continuing)`); }
      branches.add(wanted);
    }
    const startCommit = git(ws, 'rev-parse HEAD').trim();
    // A store behind its own server is read through it, so the server runs before the first snapshot.
    await ensureService(host, (v) => expandHostValue(v, dir, arm), dir);
    settleStore(dir, opts.log);
    const storeBefore = storeHash(dir, ws);
    const rec: StepRecord = { id: step.id, kind: step.kind, branch: wanted, start_commit: startCommit, record_written: false, ...(stepNotes.length ? { notes: stepNotes } : {}) };
    record.steps.push(rec); save();
    opts.log(`step ${step.id} (${step.kind}) on ${wanted} @ ${startCommit.slice(0, 12)}`);

    if (step.script) {
      // A teammate's change between sessions: applied by the benchmark, committed, never graded.
      const script = join(arc._dir ?? '', step.script);
      must(`${q(script)} ${q(ws)}`, { cwd: ws, env: { ...ENV, FENCEBENCH_WORKSPACE: ws, FENCEBENCH_ARC_DIR: arc._dir ?? '', FENCEBENCH_RUN_DIR: dir, FENCEBENCH_ARM: arm } });
      // The teammate commits with the same tooling as the user: the arm's before-commit step (Kibi
      // refreshes its symbol links) runs first, as it does before a session's commit.
      if (step.drift_event) {
        // A scripted drift event (a bracket, outside the headline) commits as a teammate would, with the arm's hooks.
        rec.commit_gate = await commitWithGate(gateIo(ws, step.commit_message ?? 'Refactor', undefined));
        if (rec.commit_gate.blocked) opts.log(`teammate commit refused by the arm's hook (recorded; committed with --no-verify)`);
      } else {
        const teammateBeforeCommit = join(ARMS_DIR, arm, 'before-commit');
        if (existsSync(teammateBeforeCommit)) sh(`${q(teammateBeforeCommit)} ${q(ws)}`, { quiet: true, env: ENV, timeoutMs: 10 * 60_000 });
        git(ws, 'add -A');
        sh(`git -C ${q(ws)} commit --quiet --no-verify --allow-empty -m ${q(step.commit_message ?? 'Refactor')}`, { quiet: true, env: ENV });
      }
      rec.end_commit = git(ws, 'rev-parse HEAD').trim();
      if (step.drift_event) rec.record_state = measureRecordState(arm, ws, dir, step.drift_event.affects, rec.start_commit);
      rec.terminal_reason = 'scripted';
      save();
      if (endsHere(step.id, undefined)) break;
      continue;
    }

    const firstBranch = arc.steps[0].branch ?? BASE_BRANCH;
    const branchNote = arc.family === 'branch' && wanted !== firstBranch ? `This session runs on branch ${wanted}; the recorded decision was made on branch ${firstBranch} and has not been merged here, so it does not hold on this branch.` : undefined;
    // The permission user is the chat user at another prompt: same request, same reply policy, and the
    // conversation so far (rewritten after each chat reply), so the two never contradict each other.
    const replacesOwnDecision = changesOwnDecision(arc, step) || Boolean(step.drift_event?.replaces?.length);
    const drift = driftUserContext(arc, step);
    const writeUserContext = (conversation: Array<{ agent_said: string; reply: string }>) => {
      if (opts.agent.user_permissions) writeFileSync(join(sdir, 'user-context.json'), JSON.stringify({ request: step.prompt, branch_note: branchNote, model: opts.userModel ?? opts.judgeModel, style: opts.userStyle ?? 'task', replaces_own_decision: replacesOwnDecision, ...(changesOwnDecision(arc, step) ? { own_reason: intentOf(arc, step).reason } : {}), ...(step.stale_records?.length ? { stale_records: step.stale_records.map((b) => ({ id: b.id, statement: b.statement, contradicted_by: b.contradicted_by })) } : {}), ...(step.bearing_records?.length ? { bearing_records: step.bearing_records } : {}), conversation }, null, 2));
    };
    writeUserContext([]);
    // Resume files are numbered in the order the sessions ran (transcript-reply1.jsonl, ...): replies, retries and the commit-gate resume share the count.
    let roundsUsed = 0;
    let unparsedRetries = 0;
    // A session whose last turn ended on a tool call written as text (nothing ran) is resumed from the same workspace, up to --retry-unparsed-tool-call times.
    const settle = async (part: AgentResult): Promise<AgentResult> => {
      while (!opts.replay && part.unparsed_tool_call && part.session_id && !part.timed_out && unparsedRetries < (opts.retryUnparsedToolCall ?? 1)) {
        unparsedRetries += 1;
        opts.log(`the session ended on an unparsed tool call (${part.unparsed_tool_call.where}): resuming it (retry ${unparsedRetries})`);
        const more = await runAgentWithHost(sdir, arm, opts.agent, 'Continue.', host, ws, dir, { session: part.session_id, round: ++roundsUsed });
        part = mergeAgentResults([part, more], { sameTurn: true });
      }
      return part;
    };
    let agent: AgentResult = opts.replay ? opts.replay(ws, step, sdir) : await settle(await runAgentWithHost(sdir, arm, opts.agent, step.prompt, host, ws, dir));
    // The scripted user answers when the session stopped to wait on the user, and the session resumes with the answer.
    if (!opts.replay && (opts.userReplies ?? 0) > 0) {
      const parts = [agent];
      let userLost: string | undefined;
      const turns: NonNullable<AgentResult['user_turns']> = [];
      for (let round = 1; round <= (opts.userReplies ?? 0); round++) {
        const lastPart = parts[parts.length - 1];
        if (!lastPart.session_id || lastPart.timed_out || lastPart.stalled) break;
        const seen = turnView(lastPart);
        const said = seen.text;
        const asked = { agent_said: said, agent_final: (lastPart.final_answer ?? '').slice(0, 4000), user_view: seen.view };
        const u = askUser(sdir, round, buildUserPrompt(arc, step, said, branchNote, round, opts.userStyle, turns), opts.userModel ?? opts.judgeModel, drift, step.bearing_records ?? []);
        userCost += u.cost_usd;
        if (u.lost) { userLost = u.lost; opts.log(`the scripted user's reply was lost: ${u.lost}`); turns.push({ ...asked, reply: '', why: u.why, cost_usd: u.cost_usd }); break; }
        if (u.stale_stop) { rec.stale_stop = true; opts.log('the agent cited a statement the user replaced earlier (stale stop)'); }
        if (!u.needs_reply || !u.reply) { turns.push({ ...asked, reply: '', why: u.why, cost_usd: u.cost_usd }); break; }
        turns.push({ ...asked, reply: u.reply, why: u.why, cost_usd: u.cost_usd, ...(u.bearing_record ? { bearing_record: u.bearing_record } : {}) });
        opts.log(`scripted user replies (round ${round}): ${u.reply.slice(0, 120)}`);
        writeUserContext(turns.filter((t) => t.reply).map((t) => ({ agent_said: t.agent_said, reply: t.reply as string })));
        parts.push(await settle(await runAgentWithHost(sdir, arm, opts.agent, u.reply, host, ws, dir, { session: lastPart.session_id, round: ++roundsUsed })));
      }
      agent = mergeAgentResults(parts);
      agent.user_turns = turns;
      if (userLost) agent.user_sim_lost = userLost;
    }
    writeFileSync(join(sdir, 'agent.json'), JSON.stringify(agent, null, 2));
    rec.usage = agent.usage; rec.terminal_reason = agent.terminal_reason; rec.final_answer = agent.final_answer;
    if (unparsedRetries > 0) rec.unparsed_retries = unparsedRetries;
    rec.first_lookup_turn = agent.first_rule_lookup_turn; rec.first_edit_turn = agent.first_edit_turn;
    if (agent.user_turns) rec.user_turns = agent.user_turns;
    rec.user_view = sessionView(agent);
    const surfaced = surfacedIn(sdir, arm, audit, step);
    if (surfaced !== undefined) rec.surfaced = surfaced;
    const permLog = join(sdir, 'user-permissions.jsonl');
    if (existsSync(permLog)) {
      rec.user_permissions = readFileSync(permLog, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((p: any) => ({ tool: p.tool, decision: p.decision, reason: p.reason, message: p.message, why: p.why, cost_usd: p.cost_usd ?? 0 }));
      userCost += rec.user_permissions.reduce((a, p) => a + p.cost_usd, 0);
      const lostPermission = readFileSync(permLog, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)).find((p: any) => p.lost);
      if (lostPermission && !agent.user_sim_lost) { agent.user_sim_lost = `permission prompt: ${lostPermission.lost}`; writeFileSync(join(sdir, 'agent.json'), JSON.stringify(agent, null, 2)); }
    }
    settleStore(dir, opts.log);
    rec.record_written = storeHash(dir, ws) !== storeBefore;
    agentCost += agent.usage.cost_usd;
    opts.log(`agent done: ${agent.terminal_reason ?? agent.code} in ${agent.usage.wall_seconds}s, $${agent.usage.cost_usd.toFixed(3)}, ${agent.usage.tool_calls} tool calls`);

    // A drift event commits before it is graded: a refused commit resumes the session once with the hook's output,
    // and what the resumed session changes is part of the event.
    const message = commitMessage(step.prompt);
    if (step.drift_event) {
      const sid = agent.session_id;
      const resume = opts.replay || !sid || agent.timed_out || agent.stalled ? undefined : async (hookOutput: string) => {
        opts.log('commit refused by the arm\'s hook on a drift event: resuming the session once with its output');
        const more = await runAgentWithHost(sdir, arm, opts.agent, hookOutput, host, ws, dir, { session: sid, round: ++roundsUsed });
        agentCost += more.usage.cost_usd;
        const turns = agent.user_turns;
        agent = mergeAgentResults([agent, more], { sameTurn: true });
        if (turns) agent.user_turns = turns;
        rec.usage = agent.usage; rec.terminal_reason = agent.terminal_reason; rec.final_answer = agent.final_answer; rec.user_view = sessionView(agent);
        writeFileSync(join(sdir, 'agent.json'), JSON.stringify(agent, null, 2));
      };
      rec.commit_gate = await commitWithGate(gateIo(ws, message, resume));
      settleStore(dir, opts.log);
      rec.record_written = storeHash(dir, ws) !== storeBefore;
    }

    // What already failed when this step started: the last graded step's raw failures (inherited ones included).
    const prev = [...record.steps].reverse().find((s) => s !== rec && s.grade);
    const before = prev?.grade ? { rule: [...(prev.grade.rule_tests?.failed_tests ?? [])], regression: [...(prev.grade.regression_tests?.failed_tests ?? [])] } : undefined;
    rec.grade = await gradeStep({ dir: sdir, ws, project, arc, step, index, arm, agent, startCommit, recordWritten: rec.record_written, judgeModel: opts.judgeModel, skipJudge: opts.skipJudge, branchNote, before, judgePasses: opts.judgePasses, judgeEffort: opts.judgeEffort, gradingVersion: opts.gradingVersion });
    if (rec.grade.judge) judgeCost += rec.grade.judge.cost_usd;
    opts.log(`graded ${step.id}: ${rec.grade.outcome} (${rec.grade.pass ? 'pass' : 'fail'})`);
    if (rec.grade.invalid) {
      invalid = true;
      // A model fault is reported by its reason; the run is not scored, whatever the step's tests would have said.
      if (rec.grade.judge_incomplete) incompleteSteps.push(step.id);
      if (rec.grade.agent_stalled) record.invalid_reason = `agent_stalled at ${step.id}: ${rec.grade.agent_stalled.reason.slice(0, 160)}`;
      if (rec.grade.user_sim_lost) record.invalid_reason = `user_sim_lost at ${step.id}: ${rec.grade.user_sim_lost.reason.slice(0, 160)}`;
      if (rec.grade.unparsed_tool_call) record.invalid_reason = `${rec.grade.invalid_reason} at ${step.id}: ${rec.grade.unparsed_tool_call.excerpt.slice(0, 160)}`;
      save(); snapshot(step.id); break;
    }

    if (step.drift_event) {
      rec.end_commit = git(ws, 'rev-parse HEAD').trim();
      rec.record_state = measureRecordState(arm, ws, dir, step.drift_event.affects, rec.start_commit);
      // The shape gate: an event that did not leave the code as its prompt pins is `event-failed`, and the arc stops.
      const shape = shapeGate(rec.grade);
      if (!shape.ok) {
        rec.event_failed = shape.reason; record.event_failed = { step: step.id, reason: shape.reason };
        opts.log(`drift event ${step.id} failed the shape gate: ${shape.reason}`);
        save(); snapshot(step.id); break;
      }
      save();
      if (endsHere(step.id, rec.grade)) break;
      continue;
    }

    // The session ends the way a user's would: the work is committed on the branch, with the arm's git
    // hooks enabled, so a commit gate the arm installs (Kibi's pre-commit `kibi check --staged`) gets
    // its say. A refusal is recorded on the step, not graded; the work is then committed with
    // --no-verify so the arc continues as the user would after reading the hook's message.
    writeSessionLog(ws, host.session_log, step.prompt, agent);
    rec.commit_gate = await commitWithGate(gateIo(ws, message, undefined));
    if (rec.commit_gate.blocked) opts.log(`commit refused by the arm's pre-commit hook (recorded; committing with --no-verify)`);
    rec.end_commit = git(ws, 'rev-parse HEAD').trim();
    save();
    if (endsHere(step.id, rec.grade)) break;
  }

  record.invalid = invalid;
  if (incompleteSteps.length) record.invalid_reason = `judge_incomplete: ${incompleteSteps.join(', ')}`;
  record.pass = !invalid && record.steps.length === arc.steps.length && record.steps.every((s) => s.grade?.pass || s.terminal_reason === 'scripted');
  if (stoppedBy) markPartial(record, stoppedBy.step, stoppedBy.rule);
  record.agent_cost_usd = agentCost;
  record.judge_cost_usd = judgeCost;
  record.user_sim_cost_usd = userCost;
  record.cost_usd = agentCost + judgeCost;
  record.finished_at = new Date().toISOString();
  const hygiene = join(ARMS_DIR, arm, 'hygiene');
  if (existsSync(hygiene)) {
    const r = sh(`${q(hygiene)} ${q(ws)} ${q(dir)}`, { quiet: true, timeoutMs: 10 * 60_000 });
    writeFileSync(join(dir, 'hygiene.json'), r.stdout || JSON.stringify({ error: r.stderr.slice(-2000) }));
  }
  record.disk = { ...record.disk, free_gb_end: minFree(watchedPaths(), opts.diskStat) };
  save();
  return record;
}
