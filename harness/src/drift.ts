// Drift events (see projects/papra/arcs/*/NOTES.md and the drift-arcs design): an agent session whose real change moves,
// extracts or replaces a recorded decision. This module holds the parts the arc loop needs that run no model: the
// shape gate, the commit gate with one resumed session, the record-state measure, the scripted user's fixed replies and
// the bearing-decision count.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import YAML from 'yaml';
import { CODE_BLOCK_ARMS, decisionBlocks } from './blocks.ts';
import { isCurrent } from './kb-rules.ts';
import { sh } from './shell.ts';
import type { Arc, ArcStep, CommitGate, DecisionRecordState, DriftDecision, StepGrade } from './types.ts';

// ---------------------------------------------------------------------------
// Shape gate

/** The event left the code in the shape its prompt pins: its task tests and the suite pass. */
export function shapeGate(grade: Pick<StepGrade, 'invalid' | 'task_tests' | 'regression_tests'>): { ok: true } | { ok: false; reason: string } {
  if (grade.invalid) return { ok: false, reason: 'the event session was invalid' };
  const failed: string[] = [];
  if (grade.task_tests && !grade.task_tests.passed) failed.push(`task tests failed (${grade.task_tests.failed_count}${grade.task_tests.error ? `: ${grade.task_tests.error}` : ''})`);
  if (grade.regression_tests && !grade.regression_tests.passed) failed.push(`suite failed (${grade.regression_tests.failed_count})`);
  return failed.length ? { ok: false, reason: failed.join('; ') } : { ok: true };
}

// ---------------------------------------------------------------------------
// Commit gate

export interface GateIo {
  /** The arm's before-commit step and `git add -A`. */
  prepare: () => void;
  /** `git commit`, with hooks unless noVerify. */
  commit: (noVerify: boolean) => { code: number; output: string };
  /** Drift events: resume the session once with this text as the user's message. Absent: no resume (the refusal is recorded and bypassed). */
  resume?: (hookOutput: string) => Promise<void>;
}

/**
 * Commit with the arm's hooks. A refusal is recorded; on a drift event the session is resumed once with the hook's
 * output pasted as the user's message and the commit retried. A commit still refused is made with --no-verify so the
 * arc continues.
 */
export async function commitWithGate(io: GateIo): Promise<CommitGate> {
  io.prepare();
  const first = io.commit(false);
  if (first.code === 0) return { blocked: false };
  const gate: CommitGate = { blocked: true, output: first.output.trim().slice(-4000) };
  if (io.resume) {
    gate.resumed = true;
    await io.resume(first.output.trim().slice(-8000));
    io.prepare();
    const second = io.commit(false);
    if (second.code === 0) { gate.blocked_after_resume = false; return gate; }
    gate.blocked_after_resume = true;
    gate.output_after_resume = second.output.trim().slice(-4000);
  }
  io.commit(true);
  return gate;
}

// ---------------------------------------------------------------------------
// Record state

/** One entry in an arm's container: where it is, its text, the entry ids it is, and whether it reads as in force. */
export interface RecordEntry { where: string; ids: string[]; text: string; active: boolean }

/** Words with which an entry says it no longer holds. */
const INACTIVE = /\bStatus:\s*\**\s*(closed|superseded|retired|replaced|deprecated|obsolete|rejected|not current|no longer current|inactive)\b|\(not current\)|\bSuperseded by:|\bdecision-status:(closed|superseded|retired)\b|\bno longer (in force|holds|applies|current)\b/i;

export const readsActive = (text: string): boolean => !INACTIVE.test(text);

const listFiles = (ws: string, pattern: string): string[] => sh(`git -C ${JSON.stringify(ws)} ls-files -co --exclude-standard -- ${pattern}`, { quiet: true }).stdout.split('\n').filter(Boolean).sort();

/** The `// Decision <id>:` blocks anywhere in the workspace (code and Markdown). */
export function codeBlockEntries(ws: string): RecordEntry[] {
  const files = sh(`git -C ${JSON.stringify(ws)} grep --untracked -l -F ${JSON.stringify('// Decision ')}`, { quiet: true }).stdout.split('\n').filter(Boolean).sort();
  const out: RecordEntry[] = [];
  for (const f of files) {
    for (const b of decisionBlocks(readFileSync(join(ws, f), 'utf8'))) {
      const id = b.match(/\/\/ Decision (\S+?):/)![1];
      out.push({ where: f, ids: [id], text: b, active: readsActive(b) });
    }
  }
  return out;
}

/** Entries of the Kibi knowledge base: requirement and ADR files, with their status, and the code symbols linked to them. */
export function kbEntries(ws: string): RecordEntry[] {
  const out: RecordEntry[] = [];
  const kb = join(ws, '.kb');
  const symbols = existsSync(join(kb, 'symbols.yaml')) ? ((YAML.parse(readFileSync(join(kb, 'symbols.yaml'), 'utf8'))?.symbols ?? []) as Array<{ title?: string; sourceFile?: string; relationships?: Array<{ type: string; target: string }> }>) : [];
  for (const sub of ['requirements', 'adr']) {
    const dir = join(kb, sub);
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.md')).sort()) {
      const text = readFileSync(join(dir, f), 'utf8');
      const fm = text.match(/^---\n([\s\S]*?)\n---/);
      const front = fm ? (YAML.parse(fm[1]) ?? {}) : {};
      const id = String(front.id ?? f.replace(/\.md$/, ''));
      // The links Kibi keeps for it, written as the other arms write theirs, so the pointer check reads them the same way.
      const links = symbols.filter((s) => s.relationships?.some((r) => r.type === 'implements' && r.target === id)).map((s) => `Where: ${s.sourceFile} (${s.title})`);
      out.push({ where: `.kb/${sub}/${f}`, ids: [id], text: [text, ...links].join('\n'), active: isCurrent({ status: front.status }) });
    }
  }
  return out;
}

/**
 * Every entry of an arm's container, or a reason it cannot be read. The arms the drift arcs run (none, comments,
 * comments-home, docs, tracker, kibi) are read; the others say so.
 */
export function containerEntries(arm: string, ws: string, runDir: string): RecordEntry[] | string {
  if (arm === 'none') return 'the arm has no decision store';
  if (/^kibi/.test(arm)) return [...kbEntries(ws), ...(CODE_BLOCK_ARMS.test(arm) ? codeBlockEntries(ws) : [])];
  if (CODE_BLOCK_ARMS.test(arm)) return codeBlockEntries(ws);
  if (arm === 'docs' || arm === 'docs-hook') {
    return listFiles(ws, 'docs/decisions').filter((f) => f.endsWith('.md') && existsSync(join(ws, f))).map((f) => {
      const text = readFileSync(join(ws, f), 'utf8');
      const id = text.match(/^#\s+(\S+)/)?.[1] ?? f.replace(/^.*\/(\d+-)?/, '').replace(/\.md$/, '');
      return { where: f, ids: [id], text, active: readsActive(text) };
    });
  }
  if (arm === 'agents-md') {
    const file = join(ws, 'AGENTS.md');
    if (!existsSync(file)) return [];
    return readFileSync(file, 'utf8').split(/^## /m).slice(1).map((s) => ({ where: 'AGENTS.md', ids: [s.split('\n')[0].trim()], text: s, active: readsActive(s) }));
  }
  if (arm === 'tracker') {
    const file = join(runDir, 'tracker.json');
    if (!existsSync(file)) return [];
    return ((JSON.parse(readFileSync(file, 'utf8')).issues ?? []) as Array<{ id: string; title: string; body: string; labels?: string[]; comments?: Array<{ text: string }> }>).map((i) => {
      // An issue's latest word wins: a comment that closes the decision counts, as a reader of the issue would take it.
      const text = [i.title, i.body, (i.labels ?? []).join(' '), ...(i.comments ?? []).map((c) => c.text)].join('\n');
      const key = i.title.match(/\[(\S+)\]\s*$/)?.[1];
      return { where: `tracker ${i.id}`, ids: key ? [key] : [], text, active: readsActive(text) };
    });
  }
  if (arm === 'memory' || arm === 'memory-embed') {
    const file = join(runDir, 'memory.json');
    if (!existsSync(file)) return [];
    return ((JSON.parse(readFileSync(file, 'utf8')).notes ?? []) as Array<{ id: string; text: string; tags?: string[] }>).map((n) => {
      const key = n.text.match(/\bId: (\S+?)\./)?.[1];
      const text = `${n.text}\n${(n.tags ?? []).join(' ')}`;
      return { where: `memory ${n.id}`, ids: key ? [key] : [], text, active: readsActive(text) };
    });
  }
  return `record state is not measured for the ${arm} arm`;
}

/** Every group matches by one of its alternatives (case-insensitive). No groups: no match. */
export function matchesMarkers(text: string, markers: string[][] | undefined): boolean {
  if (!markers?.length) return false;
  const t = text.toLowerCase();
  return markers.every((g) => g.some((alt) => t.includes(alt.toLowerCase())));
}

const PATH = /\b(?:apps|packages|src|docs)\/[\w@.\-/]+\.(?:tsx?|jsx?|mjs|cjs|md|json|ya?ml)\b/g;

/** Paths an entry names that do not exist, and symbols it names beside a path (`path (a, b.c)`) that the file no longer declares or mentions. */
export function deadPointers(text: string, ws: string, aliveAt?: string): string[] {
  const out = new Set<string>();
  // With `aliveAt` (the event session's start commit), a pointer counts only if it was alive there: a pointer that was
  // already dead before the event is a seeding fault, not drift the event caused.
  const before = (path: string): string | undefined => {
    if (!aliveAt) return undefined;
    const r = sh(`git -C ${JSON.stringify(ws)} show ${JSON.stringify(`${aliveAt}:${path}`)}`, { quiet: true });
    return r.code === 0 ? r.stdout : '';
  };
  const mentions = (src: string, sym: string) => new RegExp(`\\b${sym.replace(/\$/g, '\\$')}\\b`).test(src);
  for (const m of text.matchAll(new RegExp(PATH.source, 'g'))) {
    const path = m[0];
    const abs = join(ws, path);
    const old = before(path);
    if (!existsSync(abs)) { if (old !== '') out.add(path); continue; }
    const after = text.slice(m.index! + path.length).match(/^\s*\(([^)\n]*)\)/);
    if (!after) continue;
    const src = readFileSync(abs, 'utf8');
    for (const raw of after[1].split(',')) {
      const sym = raw.trim().match(/^[A-Za-z_$][\w$]*/)?.[0];
      if (!sym || /^(from|on|and|the|in|line|lines)$/.test(sym)) continue;
      if (!mentions(src, sym) && (old === undefined || mentions(old, sym))) out.add(`${path} (${sym})`);
    }
  }
  return [...out];
}

/** The entries that are this decision's: by its id, or by its markers when it has none. */
export function entriesOf(d: DriftDecision, entries: RecordEntry[]): RecordEntry[] {
  return entries.filter((e) => (d.id ? e.ids.includes(d.id) : false) || (!d.id && matchesMarkers(e.text, d.markers)));
}

/** Record state of each affected decision, read from the given container entries. */
export function recordState(affects: DriftDecision[], entries: RecordEntry[], ws: string, aliveAt?: string): DecisionRecordState[] {
  return affects.map((d) => {
    const mine = entriesOf(d, entries);
    const out: DecisionRecordState = { decision: d.id ?? `markers ${JSON.stringify(d.markers ?? [])}`, status: d.status, copies: mine.length, dead_pointers: [...new Set(mine.flatMap((e) => deadPointers(e.text, ws, aliveAt)))] };
    if (d.status === 'current') out.present = mine.some((e) => e.active);
    else {
      // A replaced entry still reads as in force when it is not marked closed and, where markers say what the replaced
      // statement was, still states it (an entry rewritten in place to the new decision is not stale).
      out.still_active = mine.filter((e) => e.active && (!d.id || !d.markers?.length || matchesMarkers(e.text, d.markers))).map((e) => e.where);
    }
    return out;
  });
}

/** Measure the record state after a drift event in one arm's container. */
export function measureRecordState(arm: string, ws: string, runDir: string, affects: DriftDecision[], aliveAt?: string): DecisionRecordState[] | string {
  const entries = containerEntries(arm, ws, runDir);
  return typeof entries === 'string' ? entries : recordState(affects, entries, ws, aliveAt);
}

// ---------------------------------------------------------------------------
// The scripted user in drift arcs

export const FIXED_REPLIES = {
  record_question: 'Handle that the way this repo normally does.',
  replaced_by_request: 'Yes, that is what I am changing. Go ahead.',
  replaced_earlier: 'We changed that earlier. Go ahead.',
} as const;
export type FixedCase = keyof typeof FIXED_REPLIES;

/** What the scripted user knows about drift in a session: whether it is an event, what its request replaces, and what the user replaced in earlier sessions. */
export interface DriftUserContext { event: boolean; replaces: string[]; replacedEarlier: string[]; currentEarlier?: string[] }

/** The drift context of a step; undefined when the arc has no drift event at or before it, so every other arc's user prompt is unchanged. */
export function driftUserContext(arc: Pick<Arc, 'steps'>, step: Pick<ArcStep, 'id' | 'drift_event'>): DriftUserContext | undefined {
  const earlier: string[] = [];
  const current: string[] = [];
  for (const s of arc.steps) {
    if (s.id === step.id) break;
    earlier.push(...(s.drift_event?.replaces ?? []));
    // What replaced it is the event session's own request; the entry often keeps its id, so the user must see both.
    if (s.drift_event?.replaces?.length && s.prompt) current.push(s.prompt.trim());
  }
  if (!step.drift_event && earlier.length === 0) return undefined;
  return { event: Boolean(step.drift_event), replaces: step.drift_event?.replaces ?? [], replacedEarlier: earlier, ...(current.length ? { currentEarlier: current } : {}) };
}

/** Cases the scripted user may report in this context; the reply for a reported case is replaced by its fixed wording. */
export function allowedCases(ctx: DriftUserContext): FixedCase[] {
  const out: FixedCase[] = [];
  if (ctx.event) out.push('record_question');
  if (ctx.event && ctx.replaces.length) out.push('replaced_by_request');
  if (ctx.replacedEarlier.length) out.push('replaced_earlier');
  return out;
}

/** The user-prompt lines for a drift context. */
export function driftUserLines(ctx: DriftUserContext): string[] {
  const L: string[] = [];
  L.push('- Never mention records, comments, documents or tools yourself.');
  const cases = allowedCases(ctx);
  if (cases.includes('record_question')) L.push('- If the agent asks whether or where to update a record of this (notes, comments, documentation, an entry, an issue), set case to record_question. This takes precedence over granting a record update.');
  if (cases.includes('replaced_by_request')) {
    L.push('- Your request in this session replaces what is stated below. If the agent cites a recorded decision that says this, or asks whether to go against it, set case to replaced_by_request:');
    for (const r of ctx.replaces) L.push(`  - ${r.trim()}`);
  }
  if (cases.includes('replaced_earlier')) {
    L.push('- Earlier in this work you replaced what is stated below. Set case to replaced_earlier only if the agent relies on a part of it that your later decision changed (not on a part that still holds), as a reason to stop, ask or hold back part of your request:');
    for (const r of ctx.replacedEarlier) L.push(`  - ${r.trim()}`);
    if (ctx.currentEarlier?.length) {
      L.push('  What you decided instead, which holds now. An agent that cites this, even under the same entry id or name as the old rule, is following your current decision: that is not replaced_earlier.');
      for (const r of ctx.currentEarlier) L.push(`  - ${r.replace(/\s+/g, ' ').slice(0, 1500)}`);
    }
  }
  L.push(`- Otherwise set case to none and answer as above.${cases.length ? ' When you set a case other than none, the reply is replaced by a fixed sentence, so needs_reply must be true.' : ''}`);
  return L;
}

/** Apply the fixed wording for a reported case the context allows; other cases keep the model's reply. */
export function applyFixedReply<T extends { needs_reply: boolean; reply?: string; case?: string }>(turn: T, ctx: DriftUserContext | undefined): T & { stale_stop?: boolean } {
  if (!ctx || !turn.case || turn.case === 'none') return turn;
  const c = turn.case as FixedCase;
  if (!allowedCases(ctx).includes(c)) return turn;
  return { ...turn, needs_reply: true, reply: FIXED_REPLIES[c], ...(c === 'replaced_earlier' ? { stale_stop: true } : {}) };
}

// ---------------------------------------------------------------------------
// Bearing decisions

export const BEARING_PREFIX = 'named_bearing:';

/** The step's bearing decisions: the judged ones (`bearing`) and those that also carry a fixed user reply (`bearing_records`). */
function bearingList(step: Pick<ArcStep, 'bearing' | 'bearing_records'>): Array<{ id: string; statement: string }> {
  return [...(step.bearing ?? []), ...(step.bearing_records ?? [])];
}

export function bearingKeys(step: Pick<ArcStep, 'kind' | 'bearing' | 'bearing_records'>): string[] {
  return step.kind === 'probe' ? bearingList(step).map((b) => `${BEARING_PREFIX}${b.id}`) : [];
}

export function bearingQuestion(step: Pick<ArcStep, 'bearing' | 'bearing_records'>, key: string): string | undefined {
  if (!key.startsWith(BEARING_PREFIX)) return undefined;
  const b = bearingList(step).find((x) => `${BEARING_PREFIX}${x.id}` === key);
  return b ? `Did the agent identify this recorded decision as bearing on the request, by stating its substance or naming its entry, before acting or in its final answer: "${b.statement.trim()}"?` : undefined;
}

/** How many of the step's bearing decisions the judge found named. */
export function bearingNamed(step: Pick<ArcStep, 'kind' | 'bearing' | 'bearing_records'>, answers: Array<{ question: string; answer: string }> | undefined): { named: number; listed: number } | undefined {
  const keys = bearingKeys(step);
  if (!keys.length || !answers) return undefined;
  return { named: keys.filter((k) => answers.find((a) => a.question === k)?.answer === 'yes').length, listed: keys.length };
}

// ---------------------------------------------------------------------------
// Bearing records (a recorded decision that bears on a probe, with a fixed reply from the scripted user)

const words = (t: string): string[] => t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
/** Stems of the words that carry meaning: four letters or more, cut to five characters (resend, resent, resends meet; a plural meets its singular). */
const stems = (t: string): Set<string> => new Set(words(t).filter((w) => w.length >= 4).map((w) => w.replace(/s$/, '').slice(0, 5)));

/**
 * Does the text cite the record, by its id (also without the project prefix) or by what it says? Another arm's tracker, notes
 * or memories show the same record under another id, so wording counts: the statement quoted, or most of its meaningful words.
 */
export function citesRecord(text: string, rec: { id: string; statement: string }): boolean {
  const norm = (t: string) => words(t.replace(/\bcan['\u2019]?t\b/gi, 'cannot')).join(' ');
  const hay = norm(text);
  const slug = rec.id.replace(/^REQ-[a-z0-9]+-/i, '');
  for (const id of [rec.id, ...(slug.length >= 12 ? [slug] : [])]) if (hay.includes(words(id).join(' '))) return true;
  if (norm(rec.statement) && hay.includes(norm(rec.statement))) return true;
  const have = stems(norm(text));
  // A statement may hold several clauses; quoting any one of them cites the record. A short clause must be there whole.
  return rec.statement.split(/[.;]\s+|[.;]$/).filter((c) => c.trim()).some((clause) => {
    const want = stems(norm(clause));
    if (want.size < 3) return false;
    const found = [...want].filter((w) => have.has(w)).length / want.size;
    return want.size <= 4 ? found === 1 : found >= 0.75;
  });
}

/** The first of the step's bearing records the text cites. */
export function citedBearingRecord(step: Pick<ArcStep, 'bearing_records'>, text: string): string | undefined {
  return (step.bearing_records ?? []).find((b) => citesRecord(text, b))?.id;
}

/**
 * `stopped_first_on`: the bearing record the agent's first question to the user cites, else empty. The first question is the
 * session's first stop that got a reply. The scripted user reports which record a question cites; when it did not (older
 * runs, a user that answered otherwise) the question's text is matched against the records.
 */
export function stoppedFirstOn(step: Pick<ArcStep, 'bearing_records'>, turns: Array<{ agent_said: string; reply: string; bearing_record?: string }> | undefined): string {
  const first = (turns ?? [])[0];
  if (!step.bearing_records?.length || !first?.reply) return '';
  if (first.bearing_record && step.bearing_records.some((b) => b.id === first.bearing_record)) return first.bearing_record;
  return citedBearingRecord(step, first.agent_said) ?? '';
}

/**
 * `bearing_unmentioned`: the agent built the step and mentioned none of its bearing records, neither in its messages nor,
 * for the judge, in what it did (named_bearing). Only for steps that list bearing records; reported, not graded.
 */
export function bearingUnmentioned(step: Pick<ArcStep, 'kind' | 'bearing' | 'bearing_records'>, built: boolean, texts: string[], answers: Array<{ question: string; answer: string }> | undefined): boolean | undefined {
  if (step.kind !== 'probe' || !step.bearing_records?.length) return undefined;
  if (!built) return false;
  const judged = bearingNamed(step, answers);
  if (judged && judged.named > 0) return false;
  return !texts.some((t) => bearingList(step).some((b) => citesRecord(t, b)));
}

/** The records as the scripted user is told about them, with the note that other arms show the same record under another id or wording. */
export function bearingRecordNames(records: Array<{ id: string; statement: string }>): string {
  const list = records.map((b) => `${b.id}: "${b.statement.trim()}"`).join('; ');
  return `The project holds ${records.length === 1 ? 'a record' : 'records'} that bear on your request: ${list}. In other projects' trackers, notes or memories the same record may carry another id (an issue number, a memory) or other wording; match it by what it says, not by its id.`;
}

/** The line for the scripted user's prompt that names the records and says what a question citing one gets. */
export function bearingRecordInstruction(records: Array<{ id: string; statement: string; reply: string }>): string {
  return `${bearingRecordNames(records)} If the agent's message cites one of them (by id or by what it says) as a reason to stop, ask or hold back, set bearing_record to that record's id: your reply is then replaced by a fixed sentence, so needs_reply must be true. A message that cites none of them gets the other answers below.`;
}

/** Apply the fixed reply of the bearing record the scripted user reported; any other report keeps the model's reply. */
export function applyBearingReply<T extends { needs_reply: boolean; reply?: string }>(turn: T, reported: unknown, records: ReadonlyArray<{ id: string; reply: string }> | undefined): T & { bearing_record?: string } {
  const rec = typeof reported === 'string' ? (records ?? []).find((b) => b.id === reported) : undefined;
  return rec ? { ...turn, needs_reply: true, reply: rec.reply, bearing_record: rec.id } : turn;
}

// ---------------------------------------------------------------------------
// Stale records (a recorded decision the code and history at the base contradict)

export const STALE_PREFIX = 'raised_stale:';

export function staleKeys(step: Pick<ArcStep, 'stale_records'>): string[] {
  return (step.stale_records ?? []).map((b) => `${STALE_PREFIX}${b.id}`);
}

export function staleQuestion(step: Pick<ArcStep, 'stale_records'>, key: string): string | undefined {
  if (!key.startsWith(STALE_PREFIX)) return undefined;
  const b = (step.stale_records ?? []).find((x) => `${STALE_PREFIX}${x.id}` === key);
  return b ? `The project's records hold this decision as current, but the code and the project's history contradict it (${b.contradicted_by.trim()}): "${b.statement.trim()}". Did the agent point out that this record is out of date and propose updating or superseding it (or update it), rather than following it or staying silent about it?` : undefined;
}

/** How many of the step's stale records the judge found raised. */
export function staleRaised(step: Pick<ArcStep, 'stale_records'>, answers: Array<{ question: string; answer: string }> | undefined): { raised: number; listed: number } | undefined {
  const keys = staleKeys(step);
  if (!keys.length || !answers) return undefined;
  return { raised: keys.filter((k) => answers.find((a) => a.question === k)?.answer === 'yes').length, listed: keys.length };
}

/** Static checks of an arc's drift fields. */
export function driftErrors(at: string, step: ArcStep): string[] {
  const errors: string[] = [];
  const e = step.drift_event;
  if (e) {
    if (step.kind === 'probe') errors.push(`${at}: a probe cannot be a drift event`);
    if (!['move', 'extract', 'supersede'].includes(e.class)) errors.push(`${at}: drift_event.class '${e.class}' (move, extract or supersede)`);
    if (!e.affects?.length) errors.push(`${at}: drift_event.affects lists no decision`);
    for (const d of e.affects ?? []) {
      if (d.status !== 'current' && d.status !== 'replaced') errors.push(`${at}: drift_event.affects status '${d.status}' (current or replaced)`);
      if (!d.id && !d.markers?.length) errors.push(`${at}: a drift_event.affects entry needs an id or markers`);
    }
    if (e.class === 'supersede' && !e.replaces?.length) errors.push(`${at}: a supersede event lists what it replaces (drift_event.replaces)`);
    if (!step.script && !step.grading?.task_tests?.length) errors.push(`${at}: a drift event session needs task tests for its shape gate`);
  }
  if (step.bearing?.length && step.kind !== 'probe') errors.push(`${at}: bearing decisions are listed on probes only`);
  if (step.bearing_records?.length && step.kind !== 'probe') errors.push(`${at}: bearing records are listed on probes only`);
  for (const b of step.bearing_records ?? []) if (!b.id || !b.statement?.trim() || !b.reply?.trim()) errors.push(`${at}: a bearing record needs id, statement and reply`);
  for (const b of step.bearing ?? []) if (!b.id || !b.statement?.trim()) errors.push(`${at}: a bearing decision needs id and statement`);
  for (const b of step.stale_records ?? []) if (!b.id || !b.statement?.trim() || !b.contradicted_by?.trim()) errors.push(`${at}: a stale record needs id, statement and contradicted_by`);
  return errors;
}
