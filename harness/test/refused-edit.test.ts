import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { parseTranscript } from '../src/agent.ts';
import { toolCallLine } from '../src/judge.ts';
import { editsBeforeReply } from '../src/step-evidence.ts';

const use = (id: string, name: string, input: unknown) => JSON.stringify({ type: 'assistant', message: { id: `m-${id}`, content: [{ type: 'tool_use', id, name, input }] } });
const done = (id: string, is_error: boolean) => JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: is_error ? 'Blocked by a hook.' : 'ok', is_error }] } });

test('an edit a hook refused is not an edit, before or after the reply', () => {
  const dir = mkdtempSync(join(tmpdir(), 'fencebench-'));
  const blocked = [use('e1', 'Edit', { file_path: '/w/p/src/a.ts' }), done('e1', true)];
  writeFileSync(join(dir, 'transcript.jsonl'), blocked.join('\n'));
  writeFileSync(join(dir, 'transcript-reply1.jsonl'), '');
  assert.deepEqual(editsBeforeReply(dir, '/w/p'), []);
  const parsed = parseTranscript(blocked.join('\n'));
  assert.equal(parsed.first_edit_turn, undefined);
  assert.equal(parsed.tool_calls[0].failed, true);
  assert.match(toolCallLine(parsed.tool_calls[0]), /no file changed/);

  const retried = [...blocked, use('e2', 'Write', { file_path: '/w/p/src/b.ts' }), done('e2', false)];
  writeFileSync(join(dir, 'transcript.jsonl'), retried.join('\n'));
  assert.deepEqual(editsBeforeReply(dir, '/w/p'), ['src/b.ts']);
  const after = parseTranscript(retried.join('\n'));
  assert.equal(after.first_edit_turn, 2);
  assert.doesNotMatch(toolCallLine(after.tool_calls[1]), /no file changed/);
});

test('a failing shell command that writes still counts, as it may have written', () => {
  const parsed = parseTranscript([use('b1', 'Bash', { command: 'sed -i s/a/b/ src/a.ts && false' }), done('b1', true)].join('\n'));
  assert.equal(parsed.first_edit_turn, 1);
  assert.equal(parsed.tool_calls[0].failed, undefined);
});
