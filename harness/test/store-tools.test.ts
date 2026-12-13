import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasStoreTools, STORE_TOOL, STORE_WRITE } from '../src/store-tools.ts';

test('store tools: real-tool servers and native plugin tools count as the store', () => {
  for (const t of ['mcp__mempalace__mempalace_search', 'mcp__ai-memory__memory_search', 'mcp__graphiti__search_nodes', 'hindsight_reflect', 'mcp__hindsight__hindsight_search_pages']) assert.ok(STORE_TOOL.test(t), t);
  assert.ok(!STORE_TOOL.test('Read'));
  assert.ok(hasStoreTools('hindsight', ['Read', 'hindsight_search_pages']));
  assert.ok(hasStoreTools('graphiti', ['mcp__graphiti__get_episodes']));
  assert.ok(!hasStoreTools('graphiti', ['Read', 'hindsight_search_pages']));
  assert.ok(!hasStoreTools('mempalace', ['Read']));
});

test('store writes: each new arm\'s write tools, not its reads', () => {
  for (const t of ['mcp__mempalace__mempalace_add_drawer', 'mcp__ai-memory__memory_write_page', 'hindsight_ingest_document', 'mcp__graphiti__add_memory', 'mcp__graphiti__delete_episode']) assert.ok(STORE_WRITE.test(t), t);
  for (const t of ['mcp__mempalace__mempalace_search', 'mcp__ai-memory__memory_read_page', 'hindsight_reflect', 'mcp__graphiti__search_memory_facts']) assert.ok(!STORE_WRITE.test(t), t);
});

test('Code Mode calls to a store map to its MCP tool in either property form', async () => {
  const { canonicalOpencodeToolName } = await import('../src/opencode.ts');
  for (const code of ['await tools.graphiti.add_memory({})', 'await tools["graphiti"]["add_memory"]({})', "await tools['graphiti'].add_memory({})"]) {
    assert.equal(canonicalOpencodeToolName('execute', { code }), 'mcp__graphiti__add_memory');
  }
});

test('tortoise: its MCP tools are the store, and only its graph-changing tools are writes', () => {
  assert.ok(hasStoreTools('tortoise', ['Read', 'mcp__tortoise__tortoise_search_knowledge']));
  assert.ok(!hasStoreTools('tortoise', ['Read', 'mcp__graphiti__search_nodes']));
  for (const t of ['mcp__tortoise__tortoise_create_entity', 'mcp__tortoise__tortoise_supersede_knowledge', 'mcp__tortoise__tortoise_record_decision', 'mcp__tortoise__tortoise_ingest']) {
    assert.ok(STORE_TOOL.test(t), t);
    assert.ok(STORE_WRITE.test(t), t);
  }
  for (const t of ['mcp__tortoise__tortoise_search_knowledge', 'mcp__tortoise__tortoise_list_knowledge', 'mcp__tortoise__tortoise_search', 'mcp__tortoise__tortoise_graph_overview']) {
    assert.ok(STORE_TOOL.test(t), t);
    assert.ok(!STORE_WRITE.test(t), t);
  }
});
