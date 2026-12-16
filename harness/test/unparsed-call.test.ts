import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeAgentResults, type AgentResult } from '../src/agent.ts';
import { detectUnparsedToolCall, findCallMarkup } from '../src/unparsed-call.ts';

const J = (...evs: unknown[]) => evs.map((e) => JSON.stringify(e)).join('\n') + '\n';
const init = { type: 'system', subtype: 'init', session_id: 'ses_1', model: 'km-ai-192/coder', tools: [] };
const thought = (text: string) => ({ type: 'opencode_thought', text });
const said = (text: string) => ({ type: 'assistant', message: { id: 'm', content: [{ type: 'text', text }] } });
const tool = (name: string, input: object) => ({ type: 'assistant', message: { id: 'm', content: [{ type: 'tool_use', id: 't1', name, input }] } });
const result = (terminal_reason = 'end_turn') => ({ type: 'result', subtype: terminal_reason, terminal_reason, result: '' });

test('call markup in the reasoning of the last turn, with no tool after it, is an unparsed tool call', () => {
  const t = J(init, tool('Read', { file_path: 'a.ts' }), thought('Now search the KB.\n<tool_call>\n<function=mcp__kibi__kb_search>\n<parameter=query>retention</parameter>\n</function>\n</tool_call>'), result());
  const d = detectUnparsedToolCall(t);
  assert.equal(d?.where, 'reasoning');
  assert.match(d!.excerpt, /<tool_call>/);
});

test('call markup in the final text, in the XML, function-tag and JSON shapes', () => {
  for (const text of [
    '<function=grep>\n<parameter=pattern>x</parameter>\n</function>',
    '<tool_call>{"name": "kb_search", "arguments": {"query": "x"}}</tool_call>',
    'Let me check.\n{"name": "kb_search", "arguments": {"query": "retention"}}',
    '<invoke name="Read"><parameter name="file_path">a</parameter></invoke>',
    '<|tool_call|>kb_search',
  ]) assert.equal(detectUnparsedToolCall(J(init, said(text), result()))?.where, 'text', text);
});

test('a tool call that ran after the markup makes the turn ordinary', () => {
  const t = J(init, thought('<tool_call>kb_search</tool_call>'), said('trying again'), tool('mcp__kibi__kb_search', { query: 'x' }), { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: 'ok' }] } }, said('Done. I added the limit.'), result());
  assert.equal(detectUnparsedToolCall(t), undefined);
});

test('a normal session that ends on prose that names a tool is not flagged', () => {
  const t = J(init, thought('I should call kb_search first, then edit the file with the edit tool.'), tool('mcp__kibi__kb_search', { query: 'retention' }), said('I used kb_search and mcp__kibi__kb_query; the function parseRetention now clamps to 90 days. A "name" field and "arguments" are documented in the README.'), result());
  assert.equal(detectUnparsedToolCall(t), undefined);
  assert.equal(findCallMarkup('Call kb_search with {"query": "x"} to look it up.'), undefined);
  assert.equal(findCallMarkup('use `function=` syntax or tool_call blocks'), undefined);
});

test('a session cut off by a timeout, a stall or an error is not a turn that ended on a call', () => {
  for (const reason of ['timeout', 'stalled', 'error', 'max_turns']) assert.equal(detectUnparsedToolCall(J(init, thought('<tool_call>'), result(reason))), undefined, reason);
});

test('a resumed session that went on to act clears the flag when parts are merged; one that did not keeps it', () => {
  const usage = { input_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, output_tokens: 0, cost_usd: 0, tool_calls: 0, turns: 1, wall_seconds: 1 };
  const part = (extra: Partial<AgentResult>): AgentResult => ({ code: 0, timed_out: false, usage: { ...usage }, tools_available: [], tool_calls: [], permission_denials: 0, session_id: 'ses_1', ...extra });
  const broken = { where: 'reasoning' as const, excerpt: '<tool_call>' };
  assert.equal(mergeAgentResults([part({ unparsed_tool_call: broken }), part({})]).unparsed_tool_call, undefined);
  assert.deepEqual(mergeAgentResults([part({}), part({ unparsed_tool_call: broken })]).unparsed_tool_call, broken);
});
