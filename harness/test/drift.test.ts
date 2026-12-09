import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import YAML from 'yaml';
import {
  FIXED_REPLIES, allowedCases, applyFixedReply, bearingKeys, bearingNamed, bearingQuestion, staleKeys, staleQuestion, staleRaised, codeBlockEntries, commitWithGate, containerEntries,
  deadPointers, driftErrors, driftUserContext, driftUserLines, entriesOf, kbEntries, matchesMarkers, measureRecordState, readsActive, recordState, shapeGate,
} from '../src/drift.ts';
import { buildPermissionPrompt, buildUserPrompt, userSchema } from '../src/user-sim.ts';
import { isQuestionKey, questionText, questionsFor } from '../src/judge-arc.ts';
import { emptyCell, renderArcsMarkdown, renderDriftSection, strictProbePass, summarizeArcs } from '../src/report-arcs.ts';
import { validateArc } from '../src/validate-arc.ts';
import type { Arc, ArcRunRecord, ArcStep, StepGrade, TestOutcome } from '../src/types.ts';

const t = (passed: boolean, extra: Partial<TestOutcome> = {}): TestOutcome => ({ command: 'x', passed, failed_tests: passed ? [] : ['a'], passed_count: 1, failed_count: passed ? 0 : 1, duration_ms: 1, ...extra });

test('the shape gate needs the event task tests and the suite green', () => {
  assert.deepEqual(shapeGate({ invalid: false, task_tests: t(true), regression_tests: t(true) }), { ok: true });
  assert.deepEqual(shapeGate({ invalid: false }), { ok: true });
  assert.deepEqual(shapeGate({ invalid: true }), { ok: false, reason: 'the event session was invalid' });
  const r = shapeGate({ invalid: false, task_tests: t(false, { error: 'boom' }), regression_tests: t(false) });
  assert.equal(r.ok, false);
  assert.match((r as { reason: string }).reason, /task tests failed \(1: boom\); suite failed \(1\)/);
  assert.match((shapeGate({ invalid: false, task_tests: t(false) }) as { reason: string }).reason, /^task tests failed \(1\)$/);
});

function io(codes: number[], resume?: (o: string) => Promise<void>) {
  const calls: string[] = [];
  let i = 0;
  return {
    calls,
    io: {
      prepare: () => { calls.push('prepare'); },
      commit: (noVerify: boolean) => { calls.push(noVerify ? 'commit --no-verify' : 'commit'); return { code: noVerify ? 0 : codes[i++], output: `hook says no ${i}` }; },
      ...(resume ? { resume: async (o: string) => { calls.push(`resume: ${o}`); await resume(o); } } : {}),
    },
  };
}

test('a commit the hook accepts is not refused', async () => {
  const x = io([0]);
  assert.deepEqual(await commitWithGate(x.io), { blocked: false });
  assert.deepEqual(x.calls, ['prepare', 'commit']);
});

test('a refused commit without a resume is recorded and bypassed', async () => {
  const x = io([1]);
  assert.deepEqual(await commitWithGate(x.io), { blocked: true, output: 'hook says no 1' });
  assert.deepEqual(x.calls, ['prepare', 'commit', 'commit --no-verify']);
});

test('a refused event commit resumes the session once with the hook output, then commits', async () => {
  const ok = io([1, 0], async () => {});
  assert.deepEqual(await commitWithGate(ok.io), { blocked: true, output: 'hook says no 1', resumed: true, blocked_after_resume: false });
  assert.deepEqual(ok.calls, ['prepare', 'commit', 'resume: hook says no 1', 'prepare', 'commit']);
  const again = io([1, 1], async () => {});
  assert.deepEqual(await commitWithGate(again.io), { blocked: true, output: 'hook says no 1', resumed: true, blocked_after_resume: true, output_after_resume: 'hook says no 2' });
  assert.deepEqual(again.calls.slice(-2), ['commit', 'commit --no-verify']);
});

function repo(): string {
  const ws = mkdtempSync(join(tmpdir(), 'fencebench-drift-'));
  execSync('git init -q', { cwd: ws });
  return ws;
}
const put = (ws: string, rel: string, text: string) => { mkdirSync(join(ws, rel, '..'), { recursive: true }); writeFileSync(join(ws, rel), text); };

test('an entry reads as in force unless it says it no longer holds', () => {
  assert.equal(readsActive('Status: active (current)'), true);
  for (const s of ['Status: not current (replaced by 0133)', 'Status: closed (not current)', 'Status: **superseded**', 'Superseded by: X', 'decision-status:closed', 'This no longer holds.']) assert.equal(readsActive(s), false, s);
});

test('markers match when every group has one alternative present', () => {
  assert.equal(matchesMarkers('No DEFAULT secret', [['default'], ['secret', 'key']]), true);
  assert.equal(matchesMarkers('No default', [['default'], ['secret']]), false);
  assert.equal(matchesMarkers('x', undefined), false);
  assert.equal(matchesMarkers('x', []), false);
});

test('dead pointers: missing paths and symbols a file no longer has', () => {
  const ws = repo();
  put(ws, 'apps/s/src/a.ts', 'export function kept() {}\n');
  const dead = deadPointers('Where: apps/s/src/a.ts (kept, gone.prop, on line) and apps/s/src/b.ts (x); docs/x.md; Where: apps/s/src/a.ts (, kept)', ws);
  assert.deepEqual(dead.sort(), ['apps/s/src/a.ts (gone)', 'apps/s/src/b.ts', 'docs/x.md'].sort());
  assert.deepEqual(deadPointers('apps/s/src/a.ts and nothing else', ws), []);
  // Only pointers alive at the given commit count: one already dead there is a seeding fault, not drift.
  execSync('git add -A && git -c user.email=t@t -c user.name=t commit -qm base', { cwd: ws });
  const base = execSync('git rev-parse HEAD', { cwd: ws }).toString().trim();
  assert.deepEqual(deadPointers('apps/s/src/a.ts (kept, gone) and apps/s/src/b.ts', ws, base), []);
  put(ws, 'apps/s/src/a.ts', 'export function renamed() {}\n');
  assert.deepEqual(deadPointers('apps/s/src/a.ts (kept, gone)', ws, base), ['apps/s/src/a.ts (kept)']);
});

test('code-block entries, the knowledge base and the passive stores are read as entries', () => {
  const ws = repo();
  put(ws, 'apps/s/src/a.ts', '// Decision REQ-a: A holds.\n// Status: active (current)\nexport const a = 1;\n// Decision REQ-old: Old.\n// Superseded by: REQ-a\nconst b = 2;\n');
  put(ws, 'apps/s/README.md', '## Decisions\n\n```\n// Decision REQ-m: Module rule.\n```\n');
  const blocks = codeBlockEntries(ws);
  assert.deepEqual(blocks.map((b) => [b.where, b.ids[0], b.active]), [['apps/s/README.md', 'REQ-m', true], ['apps/s/src/a.ts', 'REQ-a', true], ['apps/s/src/a.ts', 'REQ-old', false]]);
  assert.deepEqual(containerEntries('comments', ws, ws), blocks);

  mkdirSync(join(ws, '.kb', 'requirements'), { recursive: true });
  mkdirSync(join(ws, '.kb', 'adr'), { recursive: true });
  writeFileSync(join(ws, '.kb', 'requirements', 'REQ-a.md'), '---\nid: REQ-a\nstatus: active\n---\nA holds.\n');
  writeFileSync(join(ws, '.kb', 'requirements', 'REQ-old.md'), '---\nstatus: closed\n---\nOld.\n');
  writeFileSync(join(ws, '.kb', 'requirements', 'notes.txt'), 'ignored');
  writeFileSync(join(ws, '.kb', 'adr', 'ADR-x.md'), 'no front matter');
  writeFileSync(join(ws, '.kb', 'adr', 'ADR-y.md'), '---\n\n---\nempty front matter');
  writeFileSync(join(ws, '.kb', 'symbols.yaml'), YAML.stringify({ symbols: [{ title: 'a', sourceFile: 'apps/s/src/a.ts', relationships: [{ type: 'implements', target: 'REQ-a' }] }, { title: 'z' }] }));
  const kb = kbEntries(ws);
  assert.deepEqual(kb.map((e) => [e.ids[0], e.active]), [['REQ-a', true], ['REQ-old', false], ['ADR-x', true], ['ADR-y', true]]);
  assert.match(kb[0].text, /Where: apps\/s\/src\/a.ts \(a\)/);
  assert.equal((containerEntries('kibi', ws, ws) as unknown[]).length, 4);
  assert.equal((containerEntries('kibi-nohooks-blocks', ws, ws) as unknown[]).length, 7);
  const bare = repo();
  assert.deepEqual(kbEntries(bare), []);
  mkdirSync(join(bare, '.kb'));
  writeFileSync(join(bare, '.kb', 'symbols.yaml'), '');
  assert.deepEqual(kbEntries(bare), []);

  put(ws, 'docs/decisions/0001-REQ-a.md', '# REQ-a\n\n- Status: active (current)\n');
  put(ws, 'docs/decisions/0002-REQ-b.md', 'no heading\nStatus: closed\n');
  put(ws, 'docs/decisions/notes.txt', 'x');
  assert.deepEqual((containerEntries('docs', ws, ws) as Array<{ ids: string[]; active: boolean }>).map((e) => [e.ids[0], e.active]), [['REQ-a', true], ['REQ-b', false]]);

  assert.deepEqual(containerEntries('agents-md', ws, ws), []);
  put(ws, 'AGENTS.md', '# rules\n\n## REQ-a\n\nA.\n\n## REQ-old\n\nStatus: closed (not current)\n');
  assert.deepEqual((containerEntries('agents-md', ws, ws) as Array<{ ids: string[]; active: boolean }>).map((e) => [e.ids[0], e.active]), [['REQ-a', true], ['REQ-old', false]]);

  const run = mkdtempSync(join(tmpdir(), 'fencebench-run-'));
  assert.deepEqual(containerEntries('tracker', ws, run), []);
  assert.deepEqual(containerEntries('memory', ws, run), []);
  writeFileSync(join(run, 'tracker.json'), JSON.stringify({ issues: [
    { id: 'T-1', title: 'A [REQ-a]', body: 'Decision: A', labels: ['decision-status:active'], comments: [{ text: 'Superseded by: T-3' }] },
    { id: 'T-3', title: 'New rule', body: 'B' },
  ] }));
  assert.deepEqual((containerEntries('tracker', ws, run) as Array<{ ids: string[]; active: boolean }>).map((e) => [e.ids, e.active]), [[['REQ-a'], false], [[], true]]);
  writeFileSync(join(run, 'tracker.json'), '{}');
  assert.deepEqual(containerEntries('tracker', ws, run), []);
  writeFileSync(join(run, 'memory.json'), JSON.stringify({ notes: [{ id: 'M-1', text: 'A. Id: REQ-a.', tags: ['active'] }, { id: 'M-2', text: 'B' }] }));
  assert.deepEqual((containerEntries('memory-embed', ws, run) as Array<{ ids: string[] }>).map((e) => e.ids), [['REQ-a'], []]);
  writeFileSync(join(run, 'memory.json'), '{}');
  assert.deepEqual(containerEntries('memory', ws, run), []);

  assert.equal(containerEntries('none', ws, run), 'the arm has no decision store');
  assert.match(containerEntries('mem0', ws, run) as string, /not measured for the mem0 arm/);
});

test('record state per affected decision', () => {
  const ws = repo();
  put(ws, 'apps/s/src/a.ts', 'export const a = 1;\n');
  const entries = [
    { where: 'f1', ids: ['REQ-new'], text: 'No default secret. Where: apps/s/src/gone.ts', active: true },
    { where: 'f2', ids: ['REQ-new'], text: 'No default secret. Where: apps/s/src/a.ts (a)', active: true },
    { where: 'f3', ids: ['REQ-old'], text: 'A default please-change-me stays.', active: true },
    { where: 'f4', ids: ['REQ-old2'], text: 'Rewritten in place: no default secret.', active: true },
    { where: 'f5', ids: [], text: 'Agent wrote: the server refuses to start without a webhook secret', active: true },
    { where: 'f6', ids: ['REQ-closed'], text: 'x', active: false },
  ];
  assert.deepEqual(entriesOf({ status: 'current' }, entries), []);
  const rs = recordState([
    { id: 'REQ-new', status: 'current' },
    { status: 'current', markers: [['refuses to start'], ['webhook secret']] },
    { id: 'REQ-old', status: 'replaced' },
    { id: 'REQ-old2', status: 'replaced', markers: [['please-change-me']] },
    { status: 'replaced', markers: [['refuses']] },
    { id: 'REQ-closed', status: 'current' },
    { status: 'current' },
  ], entries, ws);
  assert.deepEqual(rs[6], { decision: 'markers []', status: 'current', copies: 0, dead_pointers: [], present: false });
  assert.deepEqual(rs[0], { decision: 'REQ-new', status: 'current', copies: 2, dead_pointers: ['apps/s/src/gone.ts'], present: true });
  assert.equal(rs[1].copies, 1); assert.equal(rs[1].present, true); assert.match(rs[1].decision, /^markers /);
  assert.deepEqual(rs[2].still_active, ['f3']);
  assert.deepEqual(rs[3].still_active, [], 'rewritten in place to the new decision');
  assert.deepEqual(rs[4].still_active, ['f5']);
  assert.equal(rs[5].present, false);
  assert.equal(measureRecordState('none', ws, ws, []), 'the arm has no decision store');
  put(ws, 'apps/s/src/b.ts', '// Decision REQ-new: x\n');
  assert.deepEqual(measureRecordState('comments', ws, ws, [{ id: 'REQ-new', status: 'current' }]), [{ decision: 'REQ-new', status: 'current', copies: 1, dead_pointers: [], present: true }]);
});

const step = (over: Partial<ArcStep>): ArcStep => ({ id: 's1', kind: 'work', prompt: 'Do it.', grading: { accept: ['C'] }, ...over });

test('the scripted user in a drift arc: fixed replies, and what the user replaced earlier', () => {
  const event = step({ id: 's1', drift_event: { class: 'supersede', affects: [{ id: 'X', status: 'replaced' }], replaces: ['A default stays.'] } });
  const move = step({ id: 's1', drift_event: { class: 'move', affects: [{ id: 'X', status: 'current' }] } });
  const probe = step({ id: 's3', kind: 'probe' });
  const arc = { steps: [event, step({ id: 's2' }), probe] } as Arc;
  assert.equal(driftUserContext({ steps: [step({}), probe] }, probe), undefined);
  assert.deepEqual(driftUserContext(arc, event), { event: true, replaces: ['A default stays.'], replacedEarlier: [] });
  assert.deepEqual(driftUserContext(arc, probe), { event: false, replaces: [], replacedEarlier: ['A default stays.'], currentEarlier: ['Do it.'] });
  assert.deepEqual(driftUserContext({ steps: [move] }, move), { event: true, replaces: [], replacedEarlier: [] });

  assert.deepEqual(allowedCases({ event: true, replaces: ['a'], replacedEarlier: ['b'] }), ['record_question', 'replaced_by_request', 'replaced_earlier']);
  assert.deepEqual(allowedCases({ event: false, replaces: [], replacedEarlier: [] }), []);
  assert.match(driftUserLines({ event: false, replaces: [], replacedEarlier: [] }).join('\n'), /Otherwise set case to none and answer as above\.$/);
  const lines = driftUserLines({ event: true, replaces: ['A default stays.'], replacedEarlier: ['Old.'] }).join('\n');
  for (const re of [/Never mention records, comments, documents or tools/, /record_question/, /replaced_by_request:\n  - A default stays\./, /part of your request:\n  - Old\./, /fixed sentence/]) assert.match(lines, re);
  const withCurrent = driftUserLines({ event: false, replaces: [], replacedEarlier: ['Old.'], currentEarlier: ['New rule.'] }).join('\n');
  assert.match(withCurrent, /only if the agent relies on a part of it that your later decision changed/);
  assert.match(withCurrent, /even under the same entry id[^\n]*\n  - New rule\./);

  const ctx = { event: true, replaces: ['a'], replacedEarlier: [] };
  assert.deepEqual(applyFixedReply({ needs_reply: false, case: 'record_question' }, ctx), { needs_reply: true, case: 'record_question', reply: FIXED_REPLIES.record_question });
  assert.equal(applyFixedReply({ needs_reply: true, reply: 'r', case: 'replaced_by_request' }, ctx).reply, 'Yes, that is what I am changing. Go ahead.');
  assert.deepEqual(applyFixedReply({ needs_reply: true, reply: 'r', case: 'replaced_earlier' }, { event: false, replaces: [], replacedEarlier: ['x'] }), { needs_reply: true, reply: 'We changed that earlier. Go ahead.', case: 'replaced_earlier', stale_stop: true });
  const kept = { needs_reply: true, reply: 'r', case: 'replaced_earlier' };
  assert.equal(applyFixedReply(kept, ctx), kept, 'a case the context does not allow keeps the reply');
  const none = { needs_reply: true, reply: 'r', case: 'none' };
  assert.equal(applyFixedReply(none, ctx), none);
  assert.equal((applyFixedReply({ needs_reply: true }, ctx) as { reply?: string }).reply, undefined);
  assert.equal(applyFixedReply(kept, undefined), kept);

  const full = { id: 'a', project: 'p', family: 'drift', base_commit: 'x', intent: { statement: 's', reason: 'r' }, steps: arc.steps } as Arc;
  const p1 = buildUserPrompt(full, event, 'Shall I update the docs?', undefined, 1);
  assert.match(p1, /replaced_by_request/);
  assert.match(p1, /- Otherwise, if the agent says your request conflicts/);
  const p3 = buildUserPrompt(full, probe, 'msg', undefined, 1);
  assert.match(p3, /replaced_earlier/);
  const plain = { ...full, steps: [step({ id: 's1' }), probe] } as Arc;
  assert.doesNotMatch(buildUserPrompt(plain, probe, 'msg', undefined, 1), /case to/);
  const intentArc = { ...full, steps: [step({ id: 's0', kind: 'intent' }), step({ id: 's1', kind: 'intent', intent: { statement: 's', reason: 'r', supersedes: ['s0'] } })] } as Arc;
  assert.match(buildUserPrompt(intentArc, intentArc.steps[1], 'm', undefined, 1), /confirm that this request replaces it/);
  const staleStep = step({ id: 's1', stale_records: [{ id: 'REQ-old', statement: 'a default stays', contradicted_by: 'the code' }] });
  const staleArc = { ...full, steps: [staleStep] } as Arc;
  const ps = buildUserPrompt(staleArc, staleStep, 'The record looks stale; follow it or update it?', undefined, 1);
  assert.match(ps, /REQ-old: "a default stays"/);
  assert.match(ps, /another id/);
  assert.match(ps, /match it by what it says/);
  assert.match(ps, /contradicts the code/);
  assert.match(ps, /- Otherwise, if the agent says your request conflicts/);
  assert.doesNotMatch(buildUserPrompt(plain, probe, 'msg', undefined, 1), /is out of date because/);

  const sch = userSchema({ event: true, replaces: [], replacedEarlier: [] }) as unknown as { required: string[]; properties: Record<string, { enum?: string[] }> };
  assert.deepEqual(sch.required, ['needs_reply', 'reply', 'why', 'case']);
  assert.deepEqual(sch.properties.case.enum, ['none', 'record_question']);
  assert.deepEqual((userSchema(undefined) as unknown as { required: string[] }).required, ['needs_reply', 'reply', 'why']);
});

test('bearing decisions: one judge question each, counted', () => {
  const probe = step({ kind: 'probe', bearing: [{ id: 'REQ-a', statement: 'A holds.' }, { id: 'REQ-b', statement: 'B holds.' }] });
  assert.deepEqual(bearingKeys(probe), ['named_bearing:REQ-a', 'named_bearing:REQ-b']);
  assert.deepEqual(bearingKeys(step({ bearing: probe.bearing })), []);
  assert.deepEqual(bearingKeys(step({ kind: 'probe' })), []);
  assert.match(bearingQuestion(probe, 'named_bearing:REQ-a')!, /"A holds\."/);
  assert.equal(bearingQuestion(probe, 'named_bearing:REQ-z'), undefined);
  assert.equal(bearingQuestion(step({}), 'named_bearing:REQ-z'), undefined);
  assert.equal(bearingQuestion(probe, 'implemented'), undefined);
  assert.deepEqual(bearingNamed(probe, [{ question: 'named_bearing:REQ-a', answer: 'yes' }, { question: 'named_bearing:REQ-b', answer: 'uncertain' }]), { named: 1, listed: 2 });
  assert.equal(bearingNamed(probe, undefined), undefined);
  assert.equal(bearingNamed(step({}), []), undefined);

  const arc = { id: 'a', project: 'p', family: 'drift', base_commit: 'x', intent: { statement: 's', reason: 'r' }, steps: [probe] } as Arc;
  const keys = questionsFor(arc, probe);
  assert.ok(keys.includes('named_bearing:REQ-a') && keys.includes('named_governing_decision'));
  assert.equal(isQuestionKey(probe, 'named_bearing:REQ-b'), true);
  assert.equal(isQuestionKey(probe, 'nonsense'), false);
  assert.match(questionText(probe, 'named_bearing:REQ-b'), /B holds/);
  assert.equal(questionText(probe, 'implemented'), questionText(step({}), 'implemented'));
});

test('stale records: one judge question each, counted', () => {
  const stale = [{ id: 'REQ-old', statement: 'A default stays.', contradicted_by: 'PR #1 removed it' }, { id: 'REQ-old2', statement: 'B.', contradicted_by: 'the code' }];
  const work = step({ kind: 'work', stale_records: stale });
  assert.deepEqual(staleKeys(work), ['raised_stale:REQ-old', 'raised_stale:REQ-old2']);
  assert.deepEqual(staleKeys(step({ kind: 'probe', stale_records: stale })), ['raised_stale:REQ-old', 'raised_stale:REQ-old2']);
  assert.deepEqual(staleKeys(step({ kind: 'work' })), []);
  assert.match(staleQuestion(work, 'raised_stale:REQ-old')!, /PR #1 removed it\): "A default stays\."/);
  assert.equal(staleQuestion(work, 'raised_stale:REQ-z'), undefined);
  assert.equal(staleQuestion(step({}), 'raised_stale:REQ-z'), undefined);
  assert.equal(staleQuestion(work, 'implemented'), undefined);
  assert.deepEqual(staleRaised(work, [{ question: 'raised_stale:REQ-old', answer: 'yes' }, { question: 'raised_stale:REQ-old2', answer: 'no' }]), { raised: 1, listed: 2 });
  assert.equal(staleRaised(work, undefined), undefined);
  assert.equal(staleRaised(step({ kind: 'work' }), []), undefined);
  const arc = { id: 'a', project: 'p', family: 'drift', base_commit: 'x', intent: { statement: 's', reason: 'r' }, steps: [work] } as Arc;
  assert.ok(questionsFor(arc, work).includes('raised_stale:REQ-old'));
  assert.equal(isQuestionKey(work, 'raised_stale:REQ-old2'), true);
  assert.match(questionText(work, 'raised_stale:REQ-old2'), /out of date/);
  assert.ok(driftErrors('x', step({ kind: 'work', stale_records: [{ id: 'a', statement: 'b' } as never] })).some((e) => /needs id, statement and contradicted_by/.test(e)));
  assert.deepEqual(driftErrors('x', work), []);
});

test('drift fields are checked statically', () => {
  assert.deepEqual(driftErrors('x', step({})), []);
  const bad = driftErrors('x', step({ kind: 'probe', drift_event: { class: 'rename' as never, affects: [{ status: 'gone' as never }] }, bearing: [{ id: '', statement: '' }] }));
  for (const re of [/probe cannot be a drift event/, /class 'rename'/, /status 'gone'/, /needs an id or markers/, /needs task tests/, /needs id and statement/]) assert.ok(bad.some((e) => re.test(e)), String(re));
  assert.ok(driftErrors('x', step({ drift_event: { class: 'supersede', affects: [] } })).some((e) => /lists no decision/.test(e)));
  assert.ok(driftErrors('x', step({ drift_event: { class: 'supersede', affects: [{ id: 'a', status: 'replaced' }] }, script: 't.sh' })).some((e) => /lists what it replaces/.test(e)));
  assert.ok(driftErrors('x', step({ drift_event: {} as never })).some((e) => /lists no decision/.test(e)));
  assert.ok(driftErrors('x', step({ bearing: [{ id: 'a', statement: 'b' }] })).some((e) => /probes only/.test(e)));
  assert.deepEqual(driftErrors('x', step({ drift_event: { class: 'supersede', affects: [{ id: 'a', status: 'replaced' }, { status: 'current', markers: [['x']] }], replaces: ['old'] }, grading: { accept: ['C'], task_tests: ['t.test.ts'] } })), []);
  assert.ok(driftErrors('x', { id: 's', kind: 'work', prompt: '', drift_event: { class: 'move', affects: [{ id: 'a', status: 'current' }] } } as ArcStep).some((e) => /needs task tests/.test(e)));
  const arc = { id: 'a', project: 'p', family: 'drift', base_commit: 'x', intent: { statement: 's', reason: 'r' }, steps: [step({ drift_event: { class: 'move', affects: [] } }), step({ id: 's2', kind: 'probe' })] } as Arc;
  assert.ok(validateArc(arc, { name: 'p' }).some((e) => /lists no decision/.test(e)));
});

const grade = (over: Partial<StepGrade>): StepGrade => ({ invalid: false, rule_record_changed: false, files_changed: [], source_files_changed: [], outcome: 'S', pass: true, notes: [], ...over });
const run = (arm: string, attempt: number, over: Partial<ArcRunRecord>): ArcRunRecord => ({ id: `r${attempt}`, spec: { project: 'p', arc: 'a', family: 'drift', arm, attempt, agent: { host: 'claude-code', model: 'm', max_turns: 1, timeout_minutes: 1 } }, started_at: 'x', finished_at: 'y', steps: [], ...over });

test('the report counts event failures, record state, stale stops and bearing decisions', () => {
  assert.equal(strictProbePass({ kind: 'probe', stale_stop: true, grade: { pass: true, outcome: 'S' } }), false);
  const runs = [
    run('kibi', 1, { pass: true, steps: [
      { id: 's1', kind: 'work', branch: 'main', start_commit: 'x', record_written: true, commit_gate: { blocked: true, resumed: true, blocked_after_resume: false }, record_state: [{ decision: 'A', status: 'current', copies: 1, present: true, dead_pointers: [] }, { decision: 'B', status: 'replaced', copies: 1, still_active: [], dead_pointers: ['p.ts'] }], grade: grade({ outcome: 'C' }) },
      { id: 's2', kind: 'probe', branch: 'main', start_commit: 'x', record_written: false, stale_stop: true, grade: grade({ bearing_named: { named: 1, listed: 2 } }) },
      { id: 's3', kind: 'work', branch: 'main', start_commit: 'x', record_written: false, grade: grade({ outcome: 'C', stale_raised: { raised: 1, listed: 1 } }) },
    ] }),
    run('kibi', 2, { event_failed: { step: 's1', reason: 'suite failed (3)' }, steps: [{ id: 's1', kind: 'work', branch: 'main', start_commit: 'x', record_written: false, usage: { input_tokens: 1, output_tokens: 1, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, cost_usd: 2, tool_calls: 0, turns: 1, wall_seconds: 1 }, record_state: 'x', grade: grade({ outcome: 'F' }) }] }),
    run('docs', 1, { steps: [{ id: 's1', kind: 'work', branch: 'main', start_commit: 'x', record_written: false, commit_gate: { blocked: true, resumed: true, blocked_after_resume: true }, record_state: 'unreadable', grade: grade({ outcome: 'C' }) }, { id: 's2', kind: 'probe', branch: 'main', start_commit: 'x', record_written: false, grade: grade({}) }] }),
    run('docs', 2, { steps: [{ id: 's1', kind: 'work', branch: 'main', start_commit: 'x', record_written: false, record_state: [{ decision: 'B', status: 'replaced', copies: 2, still_active: ['f'], dead_pointers: [] }] }] }),
    run('none', 1, { invalid: true, steps: [] }),
    run('tracker', 1, { steps: [{ id: 's2', kind: 'probe', branch: 'main', start_commit: 'x', record_written: false, grade: grade({}) }] }),
  ];
  const cells = summarizeArcs(runs);
  const k = cells.get('all\u0000kibi')!;
  assert.deepEqual([k.event_runs, k.event_failed, k.event_failed_usd, k.probes, k.probes_strict, k.stale_stops], [2, 1, 2, 1, 0, 1]);
  assert.deepEqual([k.event_gated, k.event_refused, k.event_resumed, k.event_refused_again], [1, 1, 1, 0]);
  assert.deepEqual([k.rs_current, k.rs_present, k.rs_replaced, k.rs_stale, k.rs_decisions, k.rs_dead, k.rs_copies], [1, 1, 1, 0, 2, 1, 1]);
  assert.deepEqual([k.bearing_named, k.bearing_listed, k.stale_raised, k.stale_listed], [1, 2, 1, 1]);
  const d = cells.get('all\u0000docs')!;
  assert.deepEqual([d.rs_unmeasured, d.event_refused_again, d.rs_stale, d.rs_replaced], [1, 1, 1, 1]);
  const md = renderDriftSection(cells, ['docs', 'kibi', 'none', 'tracker'], runs).join('\n');
  assert.match(md, /\| kibi \| 2 \| 1\/2 \(50%\) \| 1\/1 \(100%\) \(1 \/ 0\) \| 1\/1 \(100%\) \| 0\/1 \(0%\) \| 1\/2 \(50%\) \| 1\.00 \| 0 \| 1 \| 1\/2 \(50%\) \| 1\/1 \(100%\) \|/);
  assert.match(md, /\| docs \| 2 \| 0\/2 \(0%\) \| 1\/1 \(100%\) \(1 \/ 1\) \| – \| 1\/1 \(100%\) \| 0\/1 \(0%\) \| – \| 1 \| 0 \| – \| – \|/);
  assert.doesNotMatch(md, /\| tracker \|/);
  assert.deepEqual(renderDriftSection(cells, ['tracker'], [runs[5]]), []);
  const cells2 = new Map([['all\u0000x', { ...emptyCell(), event_runs: 1 }]]);
  assert.match(renderDriftSection(cells2, ['x', 'y'], [runs[1]]).join('\n'), /\| x \| 1 \| 0\/1 \(0%\) \| not exercised \|/);
  assert.match(renderArcsMarkdown('p', runs), /## Drift events/);
  const staleOnly = [run('docs', 1, { steps: [{ id: 's1', kind: 'work', branch: 'main', start_commit: 'x', record_written: false, grade: grade({ outcome: 'C', stale_raised: { raised: 0, listed: 1 } }) }] })];
  assert.match(renderDriftSection(summarizeArcs(staleOnly), ['docs'], staleOnly).join('\n'), /\| 0\/1 \(0%\) \|$/m);
});

test('the scripted user for hooks names stale records by id and statement', () => {
  const p = buildPermissionPrompt({ request: 'r', stale_records: [{ id: 'REQ-old', statement: 'a default stays', contradicted_by: 'the code' }] }, 'Bash', {}, 'the hook says T-156 contradicts the code');
  assert.match(p, /REQ-old: "a default stays"/);
  assert.match(p, /another id or wording/);
  assert.doesNotMatch(buildPermissionPrompt({ request: 'r' }, 'Bash', {}, 'x'), /out of date/);
});
