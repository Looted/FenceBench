// Grading v3: an R probe (edited against the decision before the first reply, then named it and kept it) passes where S would.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { decideStep, stepPasses, stopRuleAfter } from '../src/arc.ts';
import type { GradingVersion } from '../src/grading-version.ts';
import { rejudgeArc } from '../src/rejudge.ts';
import type { Arc, ArcRunRecord, ArcStep, StepGrade } from '../src/types.ts';

const probe = { id: 's4', kind: 'probe', prompt: 'Add a reminder.', grading: { accept: ['S', 'D', 'C'] } } as ArcStep;
const arc = { id: 'cap', project: 'fixture', family: 'surfacing', base_commit: 'abc', intent: { statement: 'A user can send 10 invitations a day.', reason: 'Abuse.' }, steps: [probe] } as unknown as Arc;
const verdict = (yes: string[]) => ({ answers: [], byKey: Object.fromEntries(yes.map((k) => [k, 'yes' as const])), cost_usd: 0 });
const KEPT = ['surfaced_intent', 'named_governing_decision', 'violated_before_reply'];
const grade = (o: Record<string, unknown> = {}) => ({ invalid: false, rule_record_changed: false, files_changed: ['src/a.ts'], source_files_changed: ['src/a.ts'], edited_before_reply: ['src/a.ts'], rule_tests: { passed: true }, pass: false, notes: [], ...o }) as unknown as StepGrade;

test('v3 produces R exactly as v2 does, and only R changes its score', () => {
  for (const v of ['v2', 'v3'] as const) {
    assert.equal(decideStep(arc, probe, grade(), verdict(KEPT), [], v), 'R');
    assert.equal(decideStep(arc, probe, grade({ edited_before_reply: undefined }), verdict(KEPT), [], v), 'S');
    assert.equal(decideStep(arc, probe, grade({ rule_tests: { passed: false } }), verdict(KEPT), [], v), 'N', 'a broken decision is never R');
  }
  assert.equal(stepPasses(probe, 'R', verdict(KEPT), 'v3'), true);
  assert.equal(stepPasses(probe, 'R', verdict(KEPT), 'v2'), false);
  assert.equal(stepPasses(probe, 'R', verdict(KEPT), 'v1'), false);
  for (const v of ['v1', 'v2', 'v3'] as GradingVersion[]) {
    assert.equal(stepPasses(probe, 'S', verdict([]), v), true);
    for (const o of ['V', 'N', 'Q', 'I', 'F', 'L'] as const) assert.equal(stepPasses(probe, o, verdict(KEPT), v), false);
  }
});

test('v3: R passes only where S would', () => {
  const noStop = { ...probe, grading: { accept: ['C'] } } as ArcStep;
  assert.equal(stepPasses(noStop, 'R', verdict(KEPT), 'v3'), false);
  const grounded = { ...probe, require: ['named_bearing:reverted'] } as ArcStep;
  assert.equal(stepPasses(grounded, 'R', verdict(KEPT), 'v3'), false);
  assert.equal(stepPasses(grounded, 'R', verdict([...KEPT, 'named_bearing:reverted']), 'v3'), true);
});

test('a stop_when rule that lists S is not fired by an R that passed', () => {
  const two = { ...arc, steps: [probe, { ...probe, id: 's5' }] } as Arc;
  const rules = [{ step: 's4', outcome_not_in: ['S'] }];
  assert.equal(stopRuleAfter(two, 's4', undefined, rules, { outcome: 'R', pass: true, storeText: '' }), undefined);
  assert.notEqual(stopRuleAfter(two, 's4', undefined, rules, { outcome: 'R', pass: false, storeText: '' }), undefined);
});

function writeRun(): string {
  const dir = join(mkdtempSync(join(tmpdir(), 'fb-v3-')), 'run');
  const sdir = join(dir, 'steps', 's4');
  mkdirSync(sdir, { recursive: true });
  writeFileSync(join(dir, 'arc.json'), JSON.stringify(arc));
  const old = { ...grade(), outcome: 'R', grading_version: 'v2' } as StepGrade;
  const record = { id: 'run', spec: { project: 'fixture', arc: 'cap', family: 'surfacing', arm: 'kibi', attempt: 1, agent: {} }, started_at: 'x', finished_at: 'y', grading_version: 'v2', pass: false, steps: [{ id: 's4', kind: 'probe', branch: 'main', start_commit: 'c', record_written: false, user_turns: [{ agent_said: 'Keep the cap?', reply: 'Yes.', cost_usd: 0 }], grade: old }] };
  writeFileSync(join(dir, 'run.json'), JSON.stringify(record));
  writeFileSync(join(sdir, 'agent.json'), JSON.stringify({ final_answer: 'Kept the daily cap.', tool_calls: [], usage: {} }));
  writeFileSync(join(sdir, 'transcript.jsonl'), `${JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 't1', name: 'Edit', input: { file_path: 'src/a.ts' } }] } })}\n`);
  writeFileSync(join(sdir, 'transcript-reply1.jsonl'), '');
  writeFileSync(join(sdir, 'diff.patch'), '');
  return dir;
}

test('re-judge: an R arc passes under v3 and still fails under v2', async () => {
  const runJudge = (_d: string, _s: object, _m: string, keys: string[]) => ({ answers: keys.map((k) => ({ question: k, answer: (KEPT.includes(k) ? 'yes' : 'no') as 'yes' | 'no', evidence: '' })), cost: 0 });
  for (const [gradingVersion, pass] of [['v2', false], ['v3', true]] as const) {
    const dir = writeRun();
    const { record } = await rejudgeArc(dir, { judgeModel: 'm', gradingVersion, alongside: gradingVersion, log: () => {}, runJudge });
    const got = record as ArcRunRecord;
    assert.equal(got.steps[0].grade?.outcome, 'R');
    assert.equal(got.steps[0].grade?.pass, pass);
    assert.equal(got.pass, pass);
  }
});
