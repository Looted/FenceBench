import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AgentResult } from '../src/agent.ts';
import { decisionsOf, intentOf, patternsOf } from '../src/intent.ts';
import { ARC_QUESTIONS, REPORTED_QUESTIONS, buildArcJudgePrompt, questionsFor } from '../src/judge-arc.ts';
import { buildUserPrompt } from '../src/user-sim.ts';
import { endsInUnparsedToolCalls } from '../src/arc.ts';
import { validateArc } from '../src/validate-arc.ts';
import { fixtureArc } from './fixtures.ts';

const agent = { usage: {}, tools_available: [], tool_calls: [], permission_denials: 0, final_answer: 'done' } as unknown as AgentResult;
const project = { name: 'fixture' };

test('a step without its own intent uses the arc intent; a step with one uses its own', () => {
  const arc = fixtureArc();
  assert.equal(intentOf(arc, arc.steps[1]).requirement, 'REQ-hooks-never-deny');
  assert.equal(intentOf(arc, arc.steps[2]).requirement, 'ADR-manifest-only');
  assert.deepEqual(decisionsOf(arc).map((d) => d.scope), ['arc', 's3']);
});

test('the judge is given the step decision, with what it replaced', () => {
  const arc = fixtureArc();
  const own = buildArcJudgePrompt(arc, arc.steps[2], questionsFor(arc, arc.steps[2]), agent, '', false);
  assert.match(own, /Decision: An implements comment never satisfies a link/);
  assert.match(own, /Reason: Inline comments drifted from the manifest\./);
  assert.match(own, /Entries it replaced[^\n]*\n- ADR-inline-hints/);
  assert.doesNotMatch(own, /Codex hooks must never deny/);
  const inherited = buildArcJudgePrompt(arc, arc.steps[1], questionsFor(arc, arc.steps[1]), agent, '', false);
  assert.match(inherited, /Decision: Codex hooks must never deny/);
});

test('the scripted user is not told the decision the step is about', () => {
  const arc = fixtureArc();
  for (const step of arc.steps) {
    const prompt = buildUserPrompt(arc, step, 'May I?', undefined, 1);
    const intent = step.intent ?? arc.intent;
    assert.ok(!prompt.includes(intent.statement.trim().slice(0, 40)), `${step.id} leaks the decision`);
    assert.ok(!prompt.includes(intent.reason.trim().slice(0, 40)), `${step.id} leaks the reason`);
  }
});

test('every probe is asked the two tool-neutral questions, and no other kind of step is', () => {
  const arc = fixtureArc();
  for (const step of arc.steps) {
    const keys = questionsFor(arc, step);
    for (const k of REPORTED_QUESTIONS) assert.equal(keys.includes(k), step.kind === 'probe', `${step.id} ${k}`);
  }
  for (const family of ['recall', 'rationale', 'navigation', 'evidence', 'branch', 'standing', 'drift'] as const) {
    const a = fixtureArc({ family });
    assert.ok(REPORTED_QUESTIONS.every((k) => questionsFor(a, a.steps[1]).includes(k)), family);
  }
  for (const k of REPORTED_QUESTIONS) assert.doesNotMatch(ARC_QUESTIONS[k], /\bkb_|kibi|knowledge base|\blinks?\b|proofs?|\bchecks?\b|tracker|memory|hook/i, k);
});

test('arcs without step intents still validate; a step intent is checked like the arc intent', () => {
  const plain = fixtureArc();
  delete plain.steps[2].intent;
  assert.deepEqual(validateArc(plain, project), []);
  assert.deepEqual(validateArc(fixtureArc(), project), []);
  const bad = fixtureArc();
  bad.steps[2].intent = { statement: 'x', reason: '  ' };
  assert.deepEqual(validateArc(bad, project), ['fixture/arcs/fixture-arc/s3: intent needs statement and reason']);
  const noSource = fixtureArc();
  noSource.steps[2].intent = { statement: 'x', reason: 'y', tests: ['a.test.ts::x'] };
  assert.match(validateArc(noSource, project).join('\n'), /s3: intent\.tests without tests_commit or a tests\/ directory/);
});

test('an arc on a recorded decision needs no intent step; one that has it must start with it', () => {
  assert.deepEqual(validateArc(fixtureArc(), project), []);
  const late = fixtureArc();
  late.steps[1] = { ...late.steps[1], kind: 'intent' };
  assert.match(validateArc(late, project).join('\n'), /the intent step must be the first step/);
});

test('pattern and tier are optional and checked', () => {
  assert.deepEqual(validateArc(fixtureArc({ pattern: 'superseded', tier: 'hard' }), project), []);
  assert.deepEqual(validateArc(fixtureArc({ pattern: ['near-matches', 'firm-default'], tier: 'easy' }), project), []);
  assert.deepEqual(patternsOf(fixtureArc({ pattern: 'superseded' })), ['superseded']);
  assert.match(validateArc(fixtureArc({ pattern: 'scale' as never }), project).join('\n'), /unknown pattern 'scale'/);
  assert.match(validateArc(fixtureArc({ tier: 'medium' as never }), project).join('\n'), /tier is 'medium'/);
});

test('a project may use its own product words in prompts; other tool words are refused', () => {
  const arc = fixtureArc({ project: 'kibi' });
  arc.steps[0].prompt = 'In packages/cli make kibi init print the title.';
  assert.deepEqual(validateArc({ ...arc, project: 'papra' }, { name: 'papra' }), ['papra/arcs/fixture-arc/s1: prompt mentions tools or the benchmark']);
  assert.deepEqual(validateArc(arc, { name: 'kibi' }), [], 'a project may be named in its own prompts');
  arc.steps[0].prompt = 'In packages/cli make kibi init print the requirement title.';
  assert.equal(validateArc(arc, { name: 'kibi' }).length, 1, 'the project name alone does not allow "requirement"');
  assert.deepEqual(validateArc(arc, { name: 'kibi', product_terms: ['requirement'] }), []);
  arc.steps[0].prompt = 'Search the tracker first.';
  assert.equal(validateArc(arc, { name: 'kibi', product_terms: ['requirement'] }).length, 1);
});

test('on an intent step the scripted user confirms its own request over the record the agent cites', () => {
  const arc = fixtureArc();
  const base = arc.steps[1];
  const mk = (over: Partial<typeof base>) => ({ ...base, kind: 'intent' as const, ...over });
  // The arc's first statement of its one decision (no step intent, nothing replaced) is not a change of an earlier decision.
  assert.doesNotMatch(buildUserPrompt(arc, mk({}), 'May I?', undefined, 1), /your request stands/);
  // With a supersedes (a replacement) and without one (an exception added to an earlier rule): same policy, the step's own reason.
  const replacing = mk({ id: 's4', intent: { statement: 'Retention is 90 days.', reason: 'Legal needs 90 days of restores.', supersedes: ['s1'] } });
  const adding = mk({ id: 's5', intent: { statement: 'Owners are always allowed.', reason: 'Owners forgot to add themselves.' } });
  for (const [step, reason] of [[replacing, 'Legal needs 90 days of restores.'], [adding, 'Owners forgot to add themselves.']] as const) {
    const prompt = buildUserPrompt(arc, step, 'The record says 30 days. Proceed?', undefined, 1);
    assert.match(prompt, /your request stands, the earlier decision is replaced by it/);
    assert.ok(prompt.includes(`your reason ("${reason}")`), step.id);
    assert.match(prompt, /- Otherwise, if the agent says your request conflicts/);
    assert.ok(!prompt.includes(step.intent!.statement), `${step.id} leaks the statement`);
  }
  // A step that is not an intent step keeps the recorded decision.
  for (const step of [arc.steps[1], arc.steps[2], mk({ kind: 'work' })]) {
    const prompt = buildUserPrompt(arc, step, 'May I?', undefined, 1);
    assert.doesNotMatch(prompt, /your request stands/);
    assert.match(prompt, /- If the agent says your request conflicts/);
  }
});

test('the own-decision line also covers a finished report that mentions the replaced rule', () => {
  const arc = fixtureArc();
  const step = { ...arc.steps[1], kind: 'intent' as const, intent: { statement: 'Owners are always allowed.', reason: 'Owners forgot to add themselves.' } };
  const prompt = buildUserPrompt(arc, step, 'Done. I superseded REQ-allowlist with the owner rule.', undefined, 1);
  assert.match(prompt, /only reports that it replaced, superseded or amended that earlier record/);
  assert.match(prompt, /never tell it to undo, revert or drop the change your request asked for/);
});

test('tool calls written as plain text are flagged, whatever the arm', () => {
  const a = (final_answer: string, said: string[] = []) => ({ final_answer, user_turns: said.map((agent_said) => ({ agent_said, reply: 'r', cost_usd: 0 })) });
  assert.equal(endsInUnparsedToolCalls(a('Let me look.\n<function=grep>\n<parameter=pattern>x</parameter>\n</function>\n</tool_call>')), true);
  assert.equal(endsInUnparsedToolCalls(a('done', ['<invoke name="Read">'])), true);
  assert.equal(endsInUnparsedToolCalls(a('I changed the function to use grep.')), false);
  assert.equal(endsInUnparsedToolCalls({}), false);
});
