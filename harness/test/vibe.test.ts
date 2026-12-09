import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { isDecisionLookup, parseTranscript } from '../src/agent.ts';
import { acpMcpServers, canonicalToolName, journalEvents, snakeKeys, vibeToolsOffered } from '../src/vibe.ts';

test('Vibe tool names map to the canonical names the harness reads', () => {
  assert.equal(canonicalToolName('bash'), 'Bash');
  assert.equal(canonicalToolName('file_system.read_file'), 'Read');
  assert.equal(canonicalToolName('search_replace'), 'Edit');
  assert.equal(canonicalToolName('mcp_tracker.tracker_search'), 'mcp__tracker__tracker_search');
  assert.equal(canonicalToolName('kibi.kb_search'), 'mcp__kibi__kb_search');
  assert.deepEqual(snakeKeys({ filePath: 'a', oldString: 'b' }), { file_path: 'a', old_string: 'b' });
});

test('an arm MCP config becomes ACP mcpServers', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fb-vibe-'));
  try {
    writeFileSync(join(dir, 'mcp.json'), JSON.stringify({ mcpServers: { tracker: { command: 'node', args: ['t.ts'], env: { A: '1' } }, web: { type: 'http', url: 'http://x' } } }));
    assert.deepEqual(acpMcpServers(join(dir, 'mcp.json')), [
      { name: 'tracker', command: 'node', args: ['t.ts'], env: [{ name: 'A', value: '1' }, { name: 'KIBI_TELEMETRY_INTERNAL', value: '1' }, { name: 'KIBI_TELEMETRY_CHANNEL', value: 'agent-test' }] },
      { type: 'http', name: 'web', url: 'http://x', headers: [] },
    ]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

/** A Vibe home holding one session journal: a completion with a read and run_typescript, the read's result, a hook appending to it, and an MCP call made from code. */
function fixtureHome(): string {
  const home = mkdtempSync(join(tmpdir(), 'fb-vibe-home-'));
  const jd = join(home, 'logs', 'session', 'unified', 's1', 'journal');
  mkdirSync(jd, { recursive: true });
  const recs = [
    { payload: { action_id: 'c1', kind: 'completion', request: {} } },
    { payload: { action_id: 'c1', result: { result: { parts: [
      { type: 'text', text: 'Reading the config.' },
      { type: 'tool_call', id: 'r1', name: 'read_file', arguments_json: '{"filePath":"src/a.ts"}' },
      { type: 'tool_call', id: 'ts1', name: 'run_typescript', arguments_json: '{"code":"tools.mcp_tracker.tracker_search({query:\\"x\\"})"}' },
    ] } } } },
    { payload: { action_id: 't1', kind: 'tool', request: { call_id: 'r1', call: { name: 'file_system.read_file', type: 'runtime_builtin' } } } },
    { payload: { action_id: 't1', result: { result: { content: [{ text: 'export const a = 1;' }] } } } },
    { payload: { action_id: 'h1', kind: 'hook', request: { hook: 'post_tool_call', hook_binding_ids: ['plugin:/ws:kibi:kibi-file-context', 'builtin:agents_md'], input: { tool_call: { action_id: 't1', call_id: 'r1', call: { name: 'file_system.read_file' } } } } } },
    { payload: { action_id: 'h1', result: { result: { hook: 'post_tool_call', output: { tool_result: { content: [{ text: 'export const a = 1;\nREQ-a: a stays 1' }] } } } } } },
    { payload: { action_id: 'p1', kind: 'tool', request: { call_id: 'typescript:1:ts1:0:tool:0', call: { group_name: 'mcp_tracker', tool_name: 'tracker_search', arguments: { query: 'x' }, type: 'provided' } } } },
    { payload: { action_id: 'p1', result: { result: { content: [{ text: 'T-1 [closed] a stays 1' }] } } } },
  ];
  writeFileSync(join(jd, '0001.jsonl'), recs.map((r) => JSON.stringify(r)).join('\n') + '\n');
  const dd = join(home, 'logs', 'mcp-descriptors', 'plugins');
  mkdirSync(dd, { recursive: true });
  writeFileSync(join(dd, 'k.json'), JSON.stringify({ sourceName: 'plugin_abc123_kibi', descriptors: [{ name: 'kb_search' }] }));
  return home;
}

test('the session journal becomes stream-json events with whole results, hook text and MCP calls from code', () => {
  const home = fixtureHome();
  try {
    const { events, records } = journalEvents(home, 'm');
    assert.equal(records, 8);
    const parsed = parseTranscript(events.map((e) => JSON.stringify(e)).join('\n'));
    assert.deepEqual(parsed.tool_calls.map((c) => c.name), ['Read', 'run_typescript', 'mcp__tracker__tracker_search']);
    assert.equal(parsed.tool_calls[0].input_summary, 'src/a.ts');
    const hook = events.find((e) => e.subtype === 'hook_response');
    assert.equal(hook.hook_name, 'PostToolUse:Read');
    assert.equal(JSON.parse(hook.output).additionalContext, '\nREQ-a: a stays 1');
    assert.ok(isDecisionLookup('mcp__tracker__tracker_search', {}));
    assert.deepEqual(parsed.evidence?.map((e) => e.kind), ['hook', 'lookup']);
    // A later part of the same session reads only the records after the earlier part's.
    assert.equal(journalEvents(home, 'm', 8).events.length, 0);
    assert.deepEqual(vibeToolsOffered(home), ['mcp__kibi__kb_search']);
  } finally { rmSync(home, { recursive: true, force: true }); }
});
