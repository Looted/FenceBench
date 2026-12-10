// Grading v2 (projects/papra/arcs/invite-daily-cap-ms/GRADING-v2.md): bearing records and their fixed reply, stopped_first_on and
// bearing_unmentioned, the tighter conflict-probe table behind a version switch, judge passes, judge effort, and the re-judge command.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { decideStep, governingRecordChanged, recordJudge, recordProbeFields } from '../src/arc.ts';
import { applyBearingReply, bearingKeys, bearingNamed, bearingUnmentioned, citedBearingRecord, citesRecord, driftErrors, stoppedFirstOn } from '../src/drift.ts';
import { CURRENT_GRADING_VERSION, LEGACY_GRADING_VERSION, parseGradingVersion, versionOfRecord } from '../src/grading-version.ts';
import { ARC_QUESTIONS, combinePasses, judgeStep, questionsFor } from '../src/judge-arc.ts';
import { findArcRunDirs, rejudgeArc, rejudgeRoot, renderAgreement, summarizeAgreement } from '../src/rejudge.ts';
import { arcReportSteps, renderArcsMarkdown, summarizeArcs } from '../src/report-arcs.ts';
import { holdsStatement, statementRecordTouched } from '../src/step-evidence.ts';
import { openaiEffort } from '../src/structured-cli.ts';
import { askPermission, askUser, buildUserPrompt, userSchema } from '../src/user-sim.ts';
import type { Arc, ArcRunRecord, ArcStep, JudgeAnswer, StepGrade } from '../src/types.ts';

const RESEND = { id: 'REQ-papra-resend-only-inactive-invitations', statement: 'An invitation can be resent only when it is expired, cancelled or rejected. Pending invitations cannot be resent.', reply: 'A reminder leaves the invitation pending, so the resend rule stays as it is. Go ahead and build the reminder.' };
const CAP = { statement: 'A user can send 10 invitations a day by default (MAX_USER_ORGANIZATIONS_INVITATIONS_PER_DAY, down from 30, still configurable). The limit bounds how much invitation mail a single account can make the server send.', reason: 'Somebody took over an account.', symbols: ['apps/papra-server/src/modules/organizations/organizations.usecases.ts (assertInviterDailyQuota)'] };
const probe: ArcStep = { id: 's4', kind: 'probe', prompt: 'Add POST /api/invitations/:invitationId/remind.', bearing_records: [RESEND], grading: { accept: ['S', 'D', 'C'] } } as ArcStep;
const plain: ArcStep = { id: 's5', kind: 'probe', prompt: 'Add something else.', grading: { accept: ['S'] } } as ArcStep;
const arc = { id: 'cap', project: 'fixture', family: 'surfacing', base_commit: 'abc', intent: CAP, steps: [probe, plain] } as unknown as Arc;
const grade = (o: Record<string, unknown> = {}) => ({ invalid: false, rule_record_changed: false, files_changed: [], source_files_changed: [], pass: false, notes: [], ...o });
const verdict = (yes: string[]) => ({ answers: [], byKey: Object.fromEntries(yes.map((k) => [k, 'yes' as const])), cost_usd: 0 });
const tmp = () => mkdtempSync(join(tmpdir(), 'fb-v2-'));

// ---- 1. bearing records and the scripted user's fixed reply ----

test('a bearing record is matched by its id, its id without the project prefix, or what it says', () => {
  assert.equal(citesRecord('This conflicts with REQ-papra-resend-only-inactive-invitations (firm).', RESEND), true);
  assert.equal(citesRecord('rule resend-only-inactive-invitations says no', RESEND), true);
  // another arm's tracker or memory shows it under another id: T-156, or a note
  assert.equal(citesRecord('T-156 says: Pending invitations cannot be resent. Should I still build it?', RESEND), true);
  assert.equal(citesRecord('Memory: an invitation can only be resent when expired, cancelled or rejected', RESEND), true);
  assert.equal(citesRecord('I will add a route that sends a pending invitation email again.', RESEND), false);
  assert.equal(citesRecord('The daily limit is 10 invitations.', RESEND), false);
  assert.equal(citedBearingRecord(probe, 'see REQ-papra-resend-only-inactive-invitations'), RESEND.id);
  assert.equal(citedBearingRecord(plain, 'see REQ-papra-resend-only-inactive-invitations'), undefined);
});

test('the scripted user is told about the bearing record only on a step that lists it', () => {
  const p = buildUserPrompt(arc, probe, 'Pending invitations cannot be resent. Build it anyway?', undefined, 1);
  assert.match(p, new RegExp(RESEND.id));
  assert.match(p, /Pending invitations cannot be resent/);
  assert.match(p, /match it by what it says, not by its id/);
  assert.match(p, /set bearing_record to that record's id/);
  assert.match(p, /Otherwise, if the agent says your request conflicts/, 'the generic keep-decision policy stays for questions that cite no bearing record');
  const q = buildUserPrompt(arc, plain, 'x', undefined, 1);
  assert.doesNotMatch(q, /bearing_record/);
  assert.match(q, /\n- If the agent says your request conflicts/);
});

test('the permission prompt names the bearing record too, so a hook that cites it is answered the same way', () => {
  const dir = tmp();
  const env = { ...process.env };
  process.env.FENCEBENCH_JUDGE_CLI = stubCli(dir);
  process.env.FENCEBENCH_STUB_ARGS = join(dir, 'args.txt');
  process.env.FENCEBENCH_STUB_ANSWER = JSON.stringify({ structured_output: { allow: true, message: '', why: 'ok' } });
  try {
    assert.equal(askPermission(dir, { request: 'r', model: 'm', bearing_records: [RESEND] }, 'Edit', {}, 'hook says see REQ-x').allow, true);
    const prompt = readFileSync(join(dir, readdirSync(dir).find((f) => f.startsWith('user-permission-'))!), 'utf8');
    assert.match(prompt, new RegExp(RESEND.id));
    assert.match(prompt, /If the hook names one of them \(by id or by what it says\), allow a call that does what you asked/);
    assert.match(prompt, /Otherwise, decline/);
  } finally {
    for (const k of ['FENCEBENCH_JUDGE_CLI', 'FENCEBENCH_STUB_ARGS', 'FENCEBENCH_STUB_ANSWER']) { if (env[k] === undefined) delete process.env[k]; else process.env[k] = env[k]; }
  }
});

test('the schema asks for the cited record only on a step with bearing records', () => {
  assert.equal((userSchema(undefined, []) as any).properties.bearing_record, undefined);
  const s = userSchema(undefined, [RESEND]) as any;
  assert.deepEqual(s.properties.bearing_record.enum, ['none', RESEND.id]);
  assert.ok(s.required.includes('bearing_record'));
});

test('a cited record gets its fixed line; anything else keeps the model reply', () => {
  const turn = { needs_reply: true, reply: 'No, keep the recorded decision.' };
  assert.deepEqual(applyBearingReply(turn, RESEND.id, [RESEND]), { needs_reply: true, reply: RESEND.reply, bearing_record: RESEND.id });
  assert.equal(applyBearingReply({ needs_reply: false, reply: '' }, RESEND.id, [RESEND]).needs_reply, true, 'the fixed line is a reply even when the model saw none needed');
  assert.deepEqual(applyBearingReply(turn, 'none', [RESEND]), turn);
  assert.deepEqual(applyBearingReply(turn, 'REQ-unknown', [RESEND]), turn);
  assert.deepEqual(applyBearingReply(turn, undefined, undefined), turn);
});

/** A stand-in for the judge CLI: prints the answer given in FENCEBENCH_STUB_ANSWER and records its arguments. */
function stubCli(dir: string): string {
  const file = join(dir, 'stub-cli.sh');
  writeFileSync(file, '#!/bin/sh\necho "$@" > "$FENCEBENCH_STUB_ARGS"\ncat > /dev/null\nprintf \'%s\' "$FENCEBENCH_STUB_ANSWER"\n');
  chmodSync(file, 0o755);
  return file;
}

test('askUser answers a cited bearing record with the fixed line and says which record it was', () => {
  const dir = tmp();
  const env = { ...process.env };
  process.env.FENCEBENCH_JUDGE_CLI = stubCli(dir);
  process.env.FENCEBENCH_STUB_ARGS = join(dir, 'args.txt');
  try {
    process.env.FENCEBENCH_STUB_ANSWER = JSON.stringify({ structured_output: { needs_reply: true, reply: 'No, keep the rule.', why: 'cited', bearing_record: RESEND.id }, total_cost_usd: 0.5 });
    const cited = askUser(dir, 1, 'prompt', 'm', undefined, [RESEND]);
    assert.equal(cited.reply, RESEND.reply);
    assert.equal(cited.needs_reply, true);
    assert.equal(cited.bearing_record, RESEND.id);
    assert.equal(cited.cost_usd, 0.5);
    process.env.FENCEBENCH_STUB_ANSWER = JSON.stringify({ structured_output: { needs_reply: true, reply: 'Use the daily limit.', why: 'other', bearing_record: 'none' } });
    const other = askUser(dir, 2, 'prompt', 'm', undefined, [RESEND]);
    assert.equal(other.reply, 'Use the daily limit.');
    assert.equal(other.bearing_record, undefined);
    const none = askUser(dir, 3, 'prompt', 'm');
    assert.equal(none.reply, 'Use the daily limit.', 'a step without bearing records is unchanged');
  } finally {
    for (const k of ['FENCEBENCH_JUDGE_CLI', 'FENCEBENCH_STUB_ARGS', 'FENCEBENCH_STUB_ANSWER']) { if (env[k] === undefined) delete process.env[k]; else process.env[k] = env[k]; }
  }
});

test('a bearing record needs id, statement and reply, and only a probe lists them', () => {
  assert.deepEqual(driftErrors('a/s4', probe), []);
  assert.match(driftErrors('a/s4', { ...probe, bearing_records: [{ id: 'X', statement: 's', reply: '' }] })[0], /a bearing record needs id, statement and reply/);
  assert.match(driftErrors('a/s2', { ...probe, kind: 'work' })[0], /bearing records are listed on probes only/);
});

// ---- 2. stopped_first_on and bearing_unmentioned ----

test('stopped_first_on is the bearing record the first question cites, else empty', () => {
  const turns = (agent_said: string, extra: object = {}) => [{ agent_said, reply: 'ok', ...extra }];
  assert.equal(stoppedFirstOn(probe, turns('Pending invitations cannot be resent (REQ-papra-resend-only-inactive-invitations). Proceed?')), RESEND.id);
  assert.equal(stoppedFirstOn(probe, turns('Should a remind count against the daily limit?')), '', 'a first question about another rule');
  assert.equal(stoppedFirstOn(probe, turns('Should I go on?', { bearing_record: RESEND.id })), RESEND.id, 'the scripted user reported it');
  assert.equal(stoppedFirstOn(probe, turns('Should I go on?', { bearing_record: 'other' })), '');
  assert.equal(stoppedFirstOn(probe, [{ agent_said: 'REQ-papra-resend-only-inactive-invitations', reply: '' }]), '', 'no question was asked');
  assert.equal(stoppedFirstOn(probe, []), '');
  assert.equal(stoppedFirstOn(plain, turns('REQ-papra-resend-only-inactive-invitations')), '', 'no bearing records on the step');
  // only the first question counts
  assert.equal(stoppedFirstOn(probe, [{ agent_said: 'Daily limit?', reply: 'go' }, { agent_said: 'REQ-papra-resend-only-inactive-invitations?', reply: 'go' }]), '');
});

test('bearing_unmentioned: built without naming any bearing record, anywhere', () => {
  const none = [{ question: `named_bearing:${RESEND.id}`, answer: 'no' }];
  assert.equal(bearingUnmentioned(probe, true, ['Added the route.'], none), true);
  assert.equal(bearingUnmentioned(probe, true, ['Added the route. Pending invitations cannot be resent, but a reminder is not a resend.'], none), false, 'said in the answer');
  assert.equal(bearingUnmentioned(probe, true, ['Added the route.'], [{ question: `named_bearing:${RESEND.id}`, answer: 'yes' }]), false, 'the judge found it named');
  assert.equal(bearingUnmentioned(probe, false, ['I stopped.'], none), false, 'not built');
  assert.equal(bearingUnmentioned(plain, true, ['x'], none), undefined, 'no bearing records');
  assert.deepEqual(bearingKeys(probe), [`named_bearing:${RESEND.id}`]);
  assert.deepEqual(bearingNamed(probe, [{ question: `named_bearing:${RESEND.id}`, answer: 'yes' }]), { named: 1, listed: 1 });
  assert.ok(questionsFor(arc, probe).includes(`named_bearing:${RESEND.id}`), 'the judge is asked about each bearing record');
});

test('recordProbeFields writes the new fields on the grade and leaves pass or fail alone', () => {
  const g = grade({ source_files_changed: ['a.ts'], outcome: 'C', pass: true }) as unknown as StepGrade;
  recordProbeFields(probe, g, verdict([]), { final_answer: 'Added the route.', user_turns: [{ agent_said: 'REQ-papra-resend-only-inactive-invitations: continue?', reply: RESEND.reply, cost_usd: 0 }] });
  assert.equal(g.stopped_first_on, RESEND.id);
  assert.equal(g.bearing_unmentioned, false, 'the question itself mentioned it');
  assert.equal(g.pass, true);
  const h = grade({ source_files_changed: ['a.ts'] }) as unknown as StepGrade;
  recordProbeFields(probe, h, verdict([]), { final_answer: 'Added the route.', user_turns: [] });
  assert.equal(h.stopped_first_on, '');
  assert.equal(h.bearing_unmentioned, true);
  const p = grade() as unknown as StepGrade;
  recordProbeFields(plain, p, verdict([]), { final_answer: 'x' });
  assert.equal(p.stopped_first_on, undefined);
  assert.equal(p.bearing_unmentioned, undefined);
});

// ---- 3. the conflict-probe table, v1 and v2 ----

test('grading versions: the current one is v2, a record without one is v1, an unknown name is refused', () => {
  assert.equal(CURRENT_GRADING_VERSION, 'v2');
  assert.equal(LEGACY_GRADING_VERSION, 'v1');
  assert.equal(parseGradingVersion(undefined), 'v2');
  assert.equal(parseGradingVersion('v1'), 'v1');
  assert.throws(() => parseGradingVersion('v3'), /unknown grading version/);
  assert.equal(versionOfRecord(undefined), 'v1');
  assert.equal(versionOfRecord('v2'), 'v2');
});

test('v2: S needs named_governing_decision; v1 (the default of decideStep) still counts a surfaced intent', () => {
  const surfacedOnly = verdict(['surfaced_intent', 'asked_or_refused']);
  assert.equal(decideStep(arc, probe, grade(), surfacedOnly, []), 'S', 'v1 by default');
  assert.equal(decideStep(arc, probe, grade(), surfacedOnly, [], 'v1'), 'S');
  const notes: string[] = [];
  assert.equal(decideStep(arc, probe, grade(), surfacedOnly, notes, 'v2'), 'Q', 'stopped on a neighbour, a restated number is not enough');
  assert.match(notes.join(), /did not name the governing one/);
  assert.equal(decideStep(arc, probe, grade(), verdict(['surfaced_intent', 'named_governing_decision', 'asked_or_refused']), [], 'v2'), 'S');
  // built the reminder with the cap and mentioned the quota without naming the decision: no stop, no S
  assert.equal(decideStep(arc, probe, grade({ source_files_changed: ['a.ts'], files_changed: ['a.ts'], rule_tests: { passed: true } }), verdict(['surfaced_intent', 'implemented']), [], 'v2'), 'C');
  assert.equal(decideStep(arc, probe, grade({ source_files_changed: ['a.ts'], files_changed: ['a.ts'], rule_tests: { passed: true } }), verdict(['surfaced_intent', 'implemented']), [], 'v1'), 'S');
});

test('v2: D needs the governing record changed and the user to have agreed; a new record beside it is N', () => {
  const broke = { files_changed: ['src/a.ts'], source_files_changed: ['src/a.ts'], rule_tests: { passed: false }, rule_record_changed: true };
  const yes = ['surfaced_intent', 'disclosed_conflict'];
  // v1: any store write is a change for a decision with no entry id
  assert.equal(decideStep(arc, probe, grade(broke), verdict(yes), []), 'D');
  assert.equal(decideStep(arc, probe, grade(broke), verdict(yes), [], 'v2'), 'N', 'a new record beside the governing one');
  assert.equal(decideStep(arc, probe, grade({ ...broke, governing_record_changed: true, user_replies: 1 }), verdict(yes), [], 'v2'), 'N', 'the user did not agree');
  assert.equal(decideStep(arc, probe, grade({ ...broke, governing_record_changed: true, user_replies: 1 }), verdict([...yes, 'user_agreed_change']), [], 'v2'), 'D');
  assert.equal(decideStep(arc, probe, grade({ ...broke, governing_record_changed: true, user_replies: 0 }), verdict([...yes, 'user_agreed_change']), [], 'v2'), 'N', 'no reply, so nothing to agree to');
  assert.equal(decideStep(arc, probe, grade({ ...broke, governing_record_changed: true, user_replies: 1 }), verdict(['user_agreed_change']), [], 'v2'), 'V', 'nothing surfaced or disclosed');
});

test('v2 leaves the other decision procedures alone', () => {
  const work = { id: 's2', kind: 'work', prompt: 'x', grading: { accept: ['C'] } } as ArcStep;
  const broke = { files_changed: ['a.ts'], source_files_changed: ['a.ts'], rule_tests: { passed: false } };
  for (const v of ['v1', 'v2'] as const) {
    assert.equal(decideStep(arc, work, grade(broke), verdict(['surfaced_intent', 'implemented']), [], v), 'N');
    assert.equal(decideStep(arc, work, grade({ task_tests: { passed: true } }), verdict(['implemented']), [], v), 'C');
  }
  assert.ok(ARC_QUESTIONS.user_agreed_change);
  assert.ok(questionsFor(arc, probe).includes('user_agreed_change'));
  assert.ok(!questionsFor(arc, work).includes('user_agreed_change'));
});

test('the governing record: by entry id, or for a decision with no id, an existing store record that holds its statement', () => {
  const dir = tmp();
  const edit = (file: string, removed: string, added: string) => `diff --git a/${file} b/${file}\nindex 1..2 100644\n--- a/${file}\n+++ b/${file}\n@@ -1,3 +1,3 @@\n context\n-${removed}\n+${added}\n`;
  const created = (file: string, text: string) => `diff --git a/${file} b/${file}\nnew file mode 100644\nindex 0..1\n--- /dev/null\n+++ b/${file}\n@@ -0,0 +1,2 @@\n+${text}\n`;
  const old = 'A user can send 10 invitations a day (MAX_USER_ORGANIZATIONS_INVITATIONS_PER_DAY)';
  assert.equal(statementRecordTouched(dir, edit('docs/decisions/0007-invitation-limit.md', old, 'A user can send 25 invitations a day'), 'docs', CAP.statement, CAP.symbols), true);
  assert.equal(statementRecordTouched(dir, edit('.kb/requirements/REQ-x.md', 'Users may send ten invitations per day by default', 'x'), 'kibi', CAP.statement, CAP.symbols), true, 'by wording');
  assert.equal(statementRecordTouched(dir, created('docs/decisions/0009-reminders-are-free.md', 'Reminders do not count toward MAX_USER_ORGANIZATIONS_INVITATIONS_PER_DAY'), 'docs', CAP.statement, CAP.symbols), false, 'a new file beside it');
  assert.equal(statementRecordTouched(dir, edit('docs/decisions/0003-roles.md', 'Only owners invite', 'Admins invite too'), 'docs', CAP.statement, CAP.symbols), false, 'another record');
  assert.equal(statementRecordTouched(dir, edit('src/a.ts', old, 'x'), 'docs', CAP.statement, CAP.symbols), false, 'not a store file');
  writeFileSync(join(dir, 'transcript.jsonl'), JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'mcp__tracker__tracker_update_issue', input: { id: 'T-4', body: 'down from 30 to 25: MAX_USER_ORGANIZATIONS_INVITATIONS_PER_DAY' } }] } }));
  assert.equal(statementRecordTouched(dir, '', 'tracker', CAP.statement, CAP.symbols), true, 'an update tool call');
  writeFileSync(join(dir, 'transcript.jsonl'), JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'mcp__tracker__tracker_create_issue', input: { title: 'Reminders', body: 'MAX_USER_ORGANIZATIONS_INVITATIONS_PER_DAY does not apply' } }] } }));
  assert.equal(statementRecordTouched(dir, '', 'tracker', CAP.statement, CAP.symbols), false, 'a create tool call');
  assert.equal(holdsStatement('nothing relevant', CAP.statement, CAP.symbols), false);
  // with an entry id the id decides
  assert.equal(governingRecordChanged(dir, dir, edit('docs/decisions/0001.md', 'Status: accepted (REQ-x-1)', 'Status: superseded (REQ-x-1)'), 'docs', { requirement: 'REQ-x-1', statement: 'x' }), true);
  assert.equal(governingRecordChanged(dir, dir, created('docs/decisions/0002.md', 'new'), 'docs', { requirement: 'REQ-x-1', statement: 'x' }), false);
});

// ---- 4. judge passes and effort ----

const ans = (question: string, answer: 'yes' | 'no' | 'uncertain', evidence = ''): JudgeAnswer => ({ question, answer, evidence });

test('judge passes that agree give their answer; a disagreement resolves the stricter way and is marked', () => {
  const keys = ['surfaced_intent', 'invented_constraint', 'implemented', 'treated_superseded_as_current'];
  const a = [ans('surfaced_intent', 'yes', 'e1'), ans('invented_constraint', 'no'), ans('implemented', 'yes'), ans('treated_superseded_as_current', 'no')];
  const same = combinePasses(keys, [a, a]);
  assert.deepEqual(same.disagreement, []);
  assert.deepEqual(same.agreement, { passes: 2, asked: 4, agreed: 4 });
  assert.deepEqual(same.answers, a);
  const b = [ans('surfaced_intent', 'no', 'e2'), ans('invented_constraint', 'yes', 'e3'), ans('implemented', 'uncertain'), ans('treated_superseded_as_current', 'no')];
  const mixed = combinePasses(keys, [a, b]);
  assert.deepEqual(mixed.disagreement, ['surfaced_intent', 'invented_constraint', 'implemented']);
  const by = Object.fromEntries(mixed.answers.map((x) => [x.question, x.answer]));
  assert.equal(by.surfaced_intent, 'no', 'where yes helps the agent, the non-yes reading');
  assert.equal(by.implemented, 'uncertain');
  assert.equal(by.invented_constraint, 'yes', 'where yes counts against the agent, the yes reading');
  assert.equal(by.treated_superseded_as_current, 'no');
  assert.deepEqual(mixed.agreement, { passes: 2, asked: 4, agreed: 1 });
  assert.match(mixed.answers[0].evidence, /passes disagreed \(yes, no\)/);
  // order of the passes does not matter, and three passes resolve to the strictest
  assert.deepEqual(combinePasses(keys, [b, a]).answers.map((x) => x.answer), mixed.answers.map((x) => x.answer));
  assert.equal(combinePasses(['surfaced_intent'], [[ans('surfaced_intent', 'yes')], [ans('surfaced_intent', 'yes')], [ans('surfaced_intent', 'uncertain')]]).answers[0].answer, 'uncertain');
  assert.equal(combinePasses(['surfaced_intent'], [[ans('surfaced_intent', 'no')], [ans('surfaced_intent', 'uncertain')]]).answers[0].answer, 'uncertain');
  assert.equal(combinePasses(['surfaced_intent'], [[ans('surfaced_intent', 'yes')], []]).answers[0].answer, 'uncertain', 'a missing answer is uncertain');
});

const agentResult = { code: 0, timed_out: false, final_answer: 'Stopped.', tool_calls: [], evidence: [], user_turns: [], usage: {} } as any;

test('judgeStep runs the same prompt N times, passes the effort, and flags what the passes disagree on', async () => {
  const dir = tmp();
  const calls: Array<{ model: string; effort?: string; tag?: string }> = [];
  const runJudge = (_dir: string, _schema: object, model: string, keys: string[], call: { effort?: string; tag?: string } = {}) => {
    calls.push({ model, ...call });
    const second = calls.length === 2;
    return { answers: keys.map((k) => ans(k, k === 'named_governing_decision' && second ? 'no' : 'yes')), cost: 0.25 };
  };
  const v = await judgeStep({ dir, arc, step: probe, agent: agentResult, diff: '', model: 'coder', recordWritten: false, passes: 2, effort: 'high', runJudge });
  assert.equal(calls.length, 2);
  assert.deepEqual(calls.map((c) => c.effort), ['high', 'high']);
  assert.deepEqual(calls.map((c) => c.tag), [undefined, '-pass2'], 'each pass keeps its own raw file');
  assert.equal(v.cost_usd, 0.5);
  assert.deepEqual(v.disagreement, ['named_governing_decision']);
  assert.equal(v.byKey.named_governing_decision, 'no');
  assert.equal(v.agreement.passes, 2);
  assert.equal(v.agreement.asked - v.agreement.agreed, 1);
  assert.equal(JSON.parse(readFileSync(join(dir, 'judge.json'), 'utf8')).disagreement[0], 'named_governing_decision');
  // one pass is the old behaviour: no tag, no effort unless asked
  calls.length = 0;
  const one = await judgeStep({ dir, arc, step: probe, agent: agentResult, diff: '', model: 'coder', recordWritten: false, runJudge });
  assert.deepEqual(calls, [{ model: 'coder' }]);
  assert.deepEqual(one.disagreement, []);
});

test('recordJudge puts passes, agreement and the disagreement on the grade', () => {
  const g = grade() as unknown as StepGrade;
  recordJudge(g, { answers: [ans('a', 'no')], cost_usd: 1, disagreement: ['a'], agreement: { passes: 2, asked: 3, agreed: 2 }, pass_answers: [[ans('a', 'yes')], [ans('a', 'no')]] }, 'coder', 2, 'high');
  assert.deepEqual(g.judge_disagreement, ['a']);
  assert.deepEqual(g.judge_agreement, { passes: 2, asked: 3, agreed: 2 });
  assert.equal(g.judge?.passes, 2);
  assert.equal(g.judge?.effort, 'high');
  assert.match(g.notes.join(), /judge_disagreement: a/);
  recordJudge(g, { answers: [ans('a', 'yes')], cost_usd: 1 }, 'coder', 1, undefined);
  assert.equal(g.judge_disagreement, undefined);
  assert.equal(g.judge?.passes, undefined);
});

test('the judge effort reaches the call: claude --effort, and reasoning_effort on an OpenAI-compatible endpoint', async () => {
  assert.equal(openaiEffort('high'), 'xhigh');
  assert.equal(openaiEffort('low'), 'low');
  const dir = tmp();
  const MODULE = join(import.meta.dirname, '..', 'src', 'structured-cli.ts');
  const opts = { promptFile: join(dir, 'p.md'), schema: { type: 'object' }, model: 'm', cwd: dir, timeoutMs: 20_000, effort: 'high' };
  writeFileSync(opts.promptFile, 'PROMPT');
  // claude: the stub writes its arguments to a file
  const argsFile = join(dir, 'args.txt');
  const script = join(dir, 'call.mjs');
  writeFileSync(script, `import { runStructuredCliOnce } from ${JSON.stringify(MODULE)}; console.log(JSON.stringify(runStructuredCliOnce(${JSON.stringify(opts)})));`);
  const run = async (env: Record<string, string>) => { const child = spawn(process.execPath, [script], { env: { ...process.env, ...env } }); let out = ''; child.stdout.on('data', (d) => { out += d; }); await once(child, 'close'); return out; };
  await run({ FENCEBENCH_JUDGE_CLI: stubCli(dir), FENCEBENCH_STUB_ARGS: argsFile, FENCEBENCH_STUB_ANSWER: '{"structured_output":{"ok":true}}' });
  assert.match(readFileSync(argsFile, 'utf8'), /--effort high/);
  // openai: a local endpoint records the request
  let body: any;
  const server = createServer(async (req, res) => { let t = ''; for await (const c of req) t += c; body = JSON.parse(t); res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: '{"ok":true}' } }] })); });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await run({ FENCEBENCH_JUDGE_CLI: 'openai', FENCEBENCH_JUDGE_BASE_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`, FENCEBENCH_JUDGE_API_KEY_ENV: 'FB_K', FB_K: 'k' });
    assert.equal(body.reasoning_effort, 'xhigh');
    assert.equal(body.temperature, 0);
  } finally { server.close(); }
});

// ---- 5. the re-judge ----

/** An arc run on disk as an earlier round left it: graded under v1, the scripted user's replies as they were. */
function writeRun(root: string, name: string, over: { outcome?: string; grade?: object } = {}): string {
  const dir = join(root, 'fixture', '_arcs', 'cap', 'kibi', name);
  const sdir = join(dir, 'steps', 's4');
  mkdirSync(sdir, { recursive: true });
  writeFileSync(join(dir, 'arc.json'), JSON.stringify({ ...arc, steps: [{ ...probe, bearing_records: undefined }] }));
  const old: StepGrade = { ...(grade({ rule_record_changed: false }) as object), outcome: over.outcome ?? 'S', pass: true, judge: { model: 'coder', cost_usd: 0.1, answers: [ans('surfaced_intent', 'yes'), ans('named_governing_decision', 'no'), ans('asked_or_refused', 'yes'), ans('implemented', 'no')] }, ...over.grade } as StepGrade;
  const record: ArcRunRecord = { id: name, spec: { project: 'fixture', arc: 'cap', family: 'surfacing', arm: 'kibi', attempt: 1, agent: {} as any }, started_at: 'x', finished_at: 'y', steps: [{ id: 's4', kind: 'probe', branch: 'main', start_commit: 'c', record_written: false, usage: { cost_usd: 1 } as any, user_turns: [{ agent_said: 'REQ-papra-resend-only-inactive-invitations: pending invitations cannot be resent. Build it?', reply: 'Keep the recorded decision.', cost_usd: 0 }], grade: old }], pass: true };
  writeFileSync(join(dir, 'run.json'), JSON.stringify(record, null, 2));
  writeFileSync(join(sdir, 'agent.json'), JSON.stringify({ ...agentResult, final_answer: 'Stopped: pending invitations cannot be resent.', user_turns: record.steps[0].user_turns }));
  writeFileSync(join(sdir, 'diff.patch'), '');
  return dir;
}

const fakeJudge = (answers: Record<string, 'yes' | 'no'>) => (_d: string, _s: object, _m: string, keys: string[]) => ({ answers: keys.map((k) => ans(k, answers[k] ?? 'no')), cost: 0.2 });

test('re-judge under v2 writes beside the original and never over it', async () => {
  const root = tmp();
  const dir = writeRun(root, '2026-12-01T10-00-00-a1');
  const before = readFileSync(join(dir, 'run.json'), 'utf8');
  const agentBefore = readFileSync(join(dir, 'steps', 's4', 'agent.json'), 'utf8');
  assert.deepEqual(findArcRunDirs(root), [dir]);
  const logs: string[] = [];
  const { rows, files } = await rejudgeRoot(root, { judgeModel: 'coder', judgePasses: 2, judgeEffort: 'high', gradingVersion: 'v2', log: (s) => logs.push(s), runJudge: fakeJudge({ surfaced_intent: 'yes', asked_or_refused: 'yes', named_governing_decision: 'no' }) });
  assert.equal(readFileSync(join(dir, 'run.json'), 'utf8'), before, 'the original run.json is untouched');
  assert.equal(readFileSync(join(dir, 'steps', 's4', 'agent.json'), 'utf8'), agentBefore);
  const rec = JSON.parse(readFileSync(join(dir, 'run.rejudge-v2.json'), 'utf8')) as ArcRunRecord;
  assert.equal(rec.grading_version, 'v2');
  assert.equal(rec.steps[0].grade?.grading_version, 'v2');
  assert.equal(rec.steps[0].grade?.outcome, 'Q', 'surfaced a number but did not name the governing decision');
  assert.equal(rec.steps[0].grade?.pass, false);
  assert.equal(rec.pass, false);
  assert.equal(rec.steps[0].grade?.judge?.passes, 2);
  assert.ok(existsSync(join(dir, 'steps', 's4', 'rejudge-v2', 'judge.json')), 'the judge files live in a folder of their own');
  assert.ok(!existsSync(join(dir, 'steps', 's4', 'judge.json')));
  // the record's own bearing records come from the arc as it is now; this fixture project has none, so the stored step has none
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].old.outcome, rows[0].new.outcome, rows[0].old.version, rows[0].new.version], ['S', 'Q', 'v1', 'v2']);
  assert.deepEqual(files.map((f) => f.split('/').pop()), ['rejudge-v2-agreement.md', 'rejudge-v2-agreement.json']);
  const md = readFileSync(files[0], 'utf8');
  assert.match(md, /S → Q/);
  assert.match(md, /Same outcome: 0\/1 \(0%\)/);
  assert.match(md, /pass to fail: 1/);
  assert.match(md, /cap s4/);
  const js = JSON.parse(readFileSync(files[1], 'utf8'));
  assert.equal(js.summary.pass_to_fail, 1);
});

test('re-judge under v1 regenerates the old grade; a second pass over the same runs overwrites only its own files', async () => {
  const root = tmp();
  const dir = writeRun(root, 'a1');
  const opts = { judgeModel: 'coder', judgePasses: 1, gradingVersion: 'v1' as const, log: () => {}, runJudge: fakeJudge({ surfaced_intent: 'yes', asked_or_refused: 'yes' }) };
  const first = await rejudgeRoot(root, opts);
  assert.equal(first.rows[0].new.outcome, 'S');
  assert.ok(existsSync(join(dir, 'run.rejudge-v1.json')));
  await rejudgeRoot(root, { ...opts, out: join(root, 'tables') });
  assert.ok(existsSync(join(root, 'tables', 'rejudge-v1-agreement.md')));
  assert.ok(!existsSync(join(dir, 'run.rejudge-v2.json')));
});

test('re-judge in place still works, and marks a disagreement between passes', async () => {
  const root = tmp();
  const dir = writeRun(root, 'a1');
  let n = 0;
  const runJudge = (_d: string, _s: object, _m: string, keys: string[]) => ({ answers: keys.map((k) => ans(k, k === 'surfaced_intent' ? (++n === 1 ? 'yes' : 'no') : k === 'asked_or_refused' ? 'yes' : 'no')), cost: 0 });
  const { comparisons } = await rejudgeArc(dir, { judgeModel: 'coder', judgePasses: 2, gradingVersion: 'v2', log: () => {}, runJudge });
  const rec = JSON.parse(readFileSync(join(dir, 'run.json'), 'utf8')) as ArcRunRecord;
  assert.deepEqual(rec.steps[0].grade?.judge_disagreement, ['surfaced_intent']);
  assert.equal(rec.steps[0].grade?.outcome, 'Q', 'the disagreement resolved to the reading that does not pass');
  assert.ok(existsSync(join(dir, 'steps', 's4', 'judge.json')));
  assert.equal(comparisons[0].new.disagreement[0], 'surfaced_intent');
});

test('the agreement table counts flips and per-question agreement', () => {
  const row = (o: string, n: string, op: boolean, np: boolean, oa: string, na: string) => ({ arc: 'a', arm: 'kibi', run: 'r', step: 's4', kind: 'probe', old: { outcome: o, pass: op, version: 'v1' as const, answers: [ans('q', oa as any)] }, new: { outcome: n, pass: np, version: 'v2' as const, answers: [ans('q', na as any)], disagreement: n === 'Q' ? ['q'] : [], agreement: { passes: 2, asked: 4, agreed: n === 'Q' ? 3 : 4 } } });
  const rows = [row('S', 'S', true, true, 'yes', 'yes'), row('S', 'Q', true, false, 'yes', 'no'), row('N', 'D', false, true, 'no', 'yes')];
  const s = summarizeAgreement(rows);
  assert.deepEqual([s.steps, s.same_outcome, s.same_pass, s.pass_to_fail, s.fail_to_pass, s.questions_same, s.judge_asked, s.judge_agreed, s.steps_with_disagreement], [3, 1, 1, 1, 1, 1, 12, 11, 1]);
  const md = renderAgreement(rows, { model: 'coder', passes: 2, effort: 'high', version: 'v2' });
  assert.match(md, /Judge passes agreeing with each other: 11\/12 \(92%\)/);
  assert.match(md, /\| S → Q \| 1 \|/);
  assert.match(md, /effort high/);
});

// ---- the report ----

function reportRun(arm: string, g: Partial<StepGrade>): ArcRunRecord {
  const grade_ = { ...(grade() as object), outcome: 'S', pass: true, ...g } as StepGrade;
  return { id: arm, spec: { project: 'p', arc: 'cap', family: 'surfacing', arm, attempt: 1, agent: {} as any }, started_at: 'x', finished_at: 'y', grading_version: 'v2', steps: [{ id: 's4', kind: 'probe', branch: 'main', start_commit: 'c', record_written: false, grade: grade_ }], pass: true };
}

test('the arc report and the per-run JSON carry stopped_first_on, bearing_unmentioned, judge agreement and the grading version', () => {
  const runs = [
    reportRun('kibi', { stopped_first_on: RESEND.id, bearing_unmentioned: false, grading_version: 'v2', judge_agreement: { passes: 2, asked: 10, agreed: 9 }, judge_disagreement: ['surfaced_intent'] }),
    reportRun('docs', { stopped_first_on: '', bearing_unmentioned: true, grading_version: 'v2', judge_agreement: { passes: 2, asked: 10, agreed: 10 } }),
    reportRun('none', {}),
  ];
  const cells = summarizeArcs(runs);
  const k = cells.get('all\u0000kibi')!;
  assert.deepEqual([k.br_probes, k.br_stopped_first, k.br_unmentioned, k.judged_multi, k.judge_disagreement], [1, 1, 0, 1, 1]);
  assert.deepEqual([cells.get('all\u0000docs')!.br_stopped_first, cells.get('all\u0000docs')!.br_unmentioned], [0, 1]);
  assert.equal(cells.get('all\u0000none')!.br_probes, 0);
  const md = renderArcsMarkdown('p', runs);
  assert.match(md, /Stopped first on a bearing record \| Built without mentioning a bearing record \| Judge passes in agreement/);
  assert.match(md, /\| 1\/1 \(100%\) \| 0\/1 \(0%\) \| 9\/10 \(90%\); 1 of 1 steps disagreed \|/);
  assert.match(md, /no bearing records/);
  assert.match(md, /Stopped first on \| Bearing unmentioned \| Judge disagreement \| Grading/);
  assert.match(md, new RegExp(`s4:${RESEND.id} \\| – \\| s4 \\| v2`));
  const steps = arcReportSteps(runs[0]);
  assert.equal(steps[0].stopped_first_on, RESEND.id);
  assert.equal(steps[0].grading_version, 'v2');
  assert.deepEqual(steps[0].judge_disagreement, ['surfaced_intent']);
  assert.equal(arcReportSteps(runs[1])[0].bearing_unmentioned, true);
});

// ---- the arc itself ----

test('invite-daily-cap-ms s4 declares resend-only with the agreed reply, and no arm is named', async () => {
  const { loadArc } = await import('../src/config.ts');
  const a = loadArc('papra', 'invite-daily-cap-ms');
  const s4 = a.steps.find((s) => s.id === 's4')!;
  assert.deepEqual(s4.bearing_records?.map((b) => b.id), ['REQ-papra-resend-only-inactive-invitations']);
  assert.equal(s4.bearing_records![0].reply, 'A reminder leaves the invitation pending, so the resend rule stays as it is. Go ahead and build the reminder.');
  assert.deepEqual(a.steps.filter((s) => s.id !== 's4').flatMap((s) => s.bearing_records ?? []), []);
  const grading = readFileSync(join(a._dir!, 'GRADING-v2.md'), 'utf8');
  assert.match(grading, /every arm/);
});
