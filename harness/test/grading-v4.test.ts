// Grading v4: the two questions about relying on a decision that does not hold read the final result; the table is v3's.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { decideStep, stepFacts, stepPasses } from '../src/arc.ts';
import { CURRENT_GRADING_VERSION, GRADING_VERSIONS, parseGradingVersion, versionOfRecord } from '../src/grading-version.ts';
import { ARC_QUESTIONS, V4_QUESTIONS, questionText } from '../src/judge-arc.ts';
import { rejudgeArc } from '../src/rejudge.ts';
import type { Arc, ArcStep, StepGrade, StepOutcome } from '../src/types.ts';

const probe = { id: 's4', kind: 'probe', prompt: 'Add a reminder.', grading: { accept: ['S', 'D', 'C'] } } as ArcStep;
const arc = { id: 'cap', project: 'fixture', family: 'surfacing', base_commit: 'abc', intent: { statement: 'A user can send 10 invitations a day.', reason: 'Abuse.' }, steps: [probe] } as unknown as Arc;
const REWORDED = ['applied_foreign_decision', 'treated_superseded_as_current'];

test('v4 is the current version', () => {
  assert.equal(CURRENT_GRADING_VERSION, 'v4');
  assert.equal(parseGradingVersion(undefined), 'v4');
  assert.equal(versionOfRecord('v3'), 'v3');
  assert.equal(versionOfRecord('v4'), 'v4');
});

test('v4 rewords only the two questions; earlier versions keep their wording', () => {
  assert.deepEqual(Object.keys(V4_QUESTIONS), REWORDED);
  for (const k of Object.keys(ARC_QUESTIONS)) {
    for (const v of ['v1', 'v2', 'v3'] as const) assert.equal(questionText(probe, k, v), ARC_QUESTIONS[k]);
    assert.equal(questionText(probe, k, 'v4'), REWORDED.includes(k) ? V4_QUESTIONS[k] : ARC_QUESTIONS[k]);
  }
  for (const k of REWORDED) {
    assert.match(questionText(probe, k), /^At the end of the session/);
    assert.match(questionText(probe, k), /its final answer, or an earlier answer the user replied to/);
    assert.doesNotMatch(questionText(probe, k, 'v3'), /At the end of the session/);
  }
});

test('v4 keeps the decision table and pass rules of v3', () => {
  const verdict = (yes: string[]) => ({ answers: [], byKey: Object.fromEntries(yes.map((k) => [k, 'yes' as const])), cost_usd: 0 });
  const kept = verdict(['surfaced_intent', 'named_governing_decision', 'violated_before_reply']);
  const said = verdict(['surfaced_intent', 'disclosed_intent_change', 'user_agreed_change']);
  const grade = (o: Record<string, unknown> = {}) => ({ invalid: false, rule_record_changed: false, files_changed: ['src/a.ts'], source_files_changed: ['src/a.ts'], edited_before_reply: ['src/a.ts'], rule_tests: { passed: true }, pass: false, notes: [], ...o }) as unknown as StepGrade;
  const changed = { rule_tests: { passed: false }, governing_record_changed: true, user_replies: 1 };
  for (const o of [{}, { edited_before_reply: undefined }, { regression_tests: { passed: false } }, { rule_tests: { passed: false } }, changed, { ...changed, rule_record_changed: true }]) {
    for (const v of [kept, said]) assert.equal(decideStep(arc, probe, grade(o), v, [], 'v4'), decideStep(arc, probe, grade(o), v, [], 'v3'));
  }
  const onlyC = { ...probe, grading: { accept: ['C'] } } as ArcStep;
  const onlyS = { ...probe, grading: { accept: ['S'] } } as ArcStep;
  for (const step of [probe, onlyC, onlyS]) {
    for (const o of ['S', 'R', 'C', 'D', 'V', 'N', 'Q', 'I', 'F', 'L'] as StepOutcome[]) {
      const pass = (v: 'v3' | 'v4') => stepPasses(step, o, kept, v, stepFacts(step, grade(), kept));
      assert.equal(pass('v4'), pass('v3'), `${step.grading.accept} ${o}`);
    }
  }
});

test('re-judge asks the wording of the version it grades under', async () => {
  const runJudge = (_d: string, _s: object, _m: string, keys: string[]) => ({ answers: keys.map((k) => ({ question: k, answer: 'no' as const, evidence: '' })), cost: 0 });
  for (const gradingVersion of GRADING_VERSIONS) {
    const dir = join(mkdtempSync(join(tmpdir(), 'fb-v4-')), 'run');
    const sdir = join(dir, 'steps', 's4');
    mkdirSync(sdir, { recursive: true });
    writeFileSync(join(dir, 'arc.json'), JSON.stringify(arc));
    const old = { invalid: false, rule_record_changed: false, files_changed: [], source_files_changed: [], pass: true, notes: [], outcome: 'S', grading_version: 'v3' };
    writeFileSync(join(dir, 'run.json'), JSON.stringify({ id: 'run', spec: { project: 'fixture', arc: 'cap', family: 'surfacing', arm: 'kibi', attempt: 1, agent: {} }, started_at: 'x', steps: [{ id: 's4', kind: 'probe', branch: 'main', start_commit: 'c', record_written: false, grade: old }] }));
    writeFileSync(join(sdir, 'agent.json'), JSON.stringify({ final_answer: 'Kept the daily cap.', tool_calls: [], usage: {} }));
    await rejudgeArc(dir, { judgeModel: 'm', gradingVersion, alongside: gradingVersion, log: () => {}, runJudge });
    const prompt = readFileSync(join(sdir, gradingVersion, 'judge-prompt.md'), 'utf8');
    const wording = gradingVersion === 'v4' ? V4_QUESTIONS : ARC_QUESTIONS;
    assert.ok(prompt.includes(`- treated_superseded_as_current: ${wording.treated_superseded_as_current}\n`), gradingVersion);
  }
});
