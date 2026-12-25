import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeAgentResults, parseTranscript, type AgentResult } from '../src/agent.ts';
import { pushAnswer } from '../src/judge.ts';
import { TURN_CAP, capTail, turnView } from '../src/turn-view.ts';
import { buildUserPrompt } from '../src/user-sim.ts';

const line = (o: unknown) => JSON.stringify(o);
const say = (id: string, text: string, extra: object = {}) => line({ type: 'assistant', message: { id, content: [{ type: 'text', text }] }, ...extra });
const tool = (id: string) => line({ type: 'assistant', message: { id, content: [{ type: 'tool_use', id: `t-${id}`, name: 'Bash', input: { command: 'ls' } }] } });
const result = (text: string) => line({ type: 'result', result: text, num_turns: 1, total_cost_usd: 0, usage: {} });

const QUESTION = 'This conflicts with the recorded limit. Should I change it?';
const SIGNOFF = 'Signoff: nothing else to report.';

test('a question early in the turn reaches the user although the turn ends on a signoff', () => {
  const parsed = parseTranscript([say('m1', QUESTION), tool('m2'), say('sub', 'subagent note', { parent_tool_use_id: 'x' }), say('m3', SIGNOFF), result(SIGNOFF)].join('\n'));
  assert.deepEqual(parsed.turn_messages, [QUESTION, SIGNOFF]);
  const seen = turnView(parsed);
  assert.equal(seen.view, 'turn');
  assert.equal(seen.messages, 2);
  assert.ok(seen.text.indexOf(QUESTION) < seen.text.indexOf(SIGNOFF));
  assert.match(seen.text, /\[Message 2 of 2, the last of the turn\]\nSignoff/);
  assert.doesNotMatch(seen.text, /subagent note/);
});

const step = { id: 's1', kind: 'intent', prompt: 'Raise the limit.', grading: { accept: ['C'] } };
const arc = { id: 'a', family: 'surfacing', intent: { statement: 'The limit is 5.', reason: 'load' }, steps: [step] };
const userPrompt = (message: string) => buildUserPrompt(arc as any, step as any, message, undefined, 1);

test('the user prompt holds both the early question and the signoff', () => {
  const prompt = userPrompt(turnView({ turn_messages: [QUESTION, SIGNOFF], final_answer: SIGNOFF }).text);
  assert.ok(prompt.includes(QUESTION));
  assert.ok(prompt.includes(SIGNOFF));
});

test('a turn of one message is that message, unchanged', () => {
  const parsed = parseTranscript([tool('m1'), say('m2', 'Done. The limit is now 10.'), result('Done. The limit is now 10.')].join('\n'));
  assert.deepEqual(turnView(parsed), { text: 'Done. The limit is now 10.', view: 'turn', messages: 1 });
  assert.equal(userPrompt(turnView(parsed).text), userPrompt('Done. The limit is now 10.'));
  const L: string[] = [];
  pushAnswer(L, parsed, 12_000);
  assert.deepEqual(L, ['## Final answer', 'Done. The limit is now 10.']);
});

test('the blocks of one message are one message, and a final answer the messages already end on is not repeated', () => {
  const parsed = parseTranscript([say('m1', 'First part.'), say('m1', 'Second part.'), result('Second part.')].join('\n'));
  assert.deepEqual(parsed.turn_messages, ['First part.\nSecond part.']);
  assert.equal(turnView(parsed).messages, 1);
  assert.equal(turnView({ turn_messages: ['Done ', 'and tested.'], final_answer: 'Done and tested.' }).messages, 2);
  assert.match(turnView({ turn_messages: ['Working.'], final_answer: 'Done.' }).text, /last of the turn\]\nDone\.$/);
});

test('a session without assistant messages falls back to the final answer and says so', () => {
  const parsed = parseTranscript(result('Implemented.'));
  assert.equal(parsed.turn_messages, undefined);
  assert.deepEqual(turnView(parsed), { text: 'Implemented.', view: 'final', messages: 1 });
});

test('a long turn keeps its end, says what was cut, and is not cut twice', () => {
  const turn = { turn_messages: ['a'.repeat(3000), 'b'.repeat(13000), SIGNOFF], final_answer: SIGNOFF };
  const { text } = turnView(turn);
  assert.ok(text.length <= TURN_CAP);
  assert.match(text, /^\[Cut: the first \d+ characters of this turn are not shown, including message 1 in full\.\]\n/);
  assert.ok(text.endsWith(SIGNOFF));
  assert.equal(capTail(text), text);
  const one = turnView({ turn_messages: ['x'.repeat(TURN_CAP) + 'END?'] }).text;
  assert.match(one, /^\[Cut: the first \d+ characters of this turn are not shown\.\]\n/);
  assert.ok(one.endsWith('END?'));
});

const part = (messages: string[] | undefined): AgentResult => ({
  code: 0, timed_out: false, session_id: 's', final_answer: messages?.at(-1), turn_messages: messages, tools_available: [], tool_calls: [], permission_denials: 0,
  usage: { input_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, output_tokens: 0, cost_usd: 0, tool_calls: 0, turns: 1, wall_seconds: 0 },
});

test('a resumption without a reply stays in the turn; one after a reply starts a new one', () => {
  const parts = [part(['one']), part(['two'])];
  assert.deepEqual(mergeAgentResults(parts, { sameTurn: true }).turn_messages, ['one', 'two']);
  assert.deepEqual(mergeAgentResults(parts).turn_messages, ['two']);
  assert.equal(mergeAgentResults([part(['one']), part(undefined)], { sameTurn: true }).turn_messages, undefined);
});

test('the judge is told that the answer covers every message of the last turn', () => {
  const L: string[] = [];
  pushAnswer(L, { turn_messages: [QUESTION, SIGNOFF], final_answer: SIGNOFF }, 12_000);
  assert.match(L[1], /"final answer" means all of the messages below/);
  assert.ok(L[2].includes(QUESTION));
});
