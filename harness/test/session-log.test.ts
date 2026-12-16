import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeSessionLog } from '../src/arc.ts';

test('the session log keeps the dialogue in order, one numbered file per session', () => {
  const ws = mkdtempSync(join(tmpdir(), 'fb-log-'));
  writeSessionLog(ws, '.sessions', 'Lower the limit to 10.', { final_answer: 'Done.', user_turns: [{ agent_said: 'Per user or per org?', reply: 'Per user, for now.', cost_usd: 0 }] } as any);
  writeSessionLog(ws, '.sessions', 'Add a reminder route.', { final_answer: 'Added.' } as any);
  assert.deepEqual(readdirSync(join(ws, '.sessions')).sort(), ['session-01.md', 'session-02.md']);
  const first = readFileSync(join(ws, '.sessions', 'session-01.md'), 'utf8');
  assert.ok(first.indexOf('Lower the limit') < first.indexOf('Per user or per org?'));
  assert.ok(first.indexOf('Per user, for now.') < first.indexOf('Done.'));
  assert.match(readFileSync(join(ws, '.sessions', 'session-02.md'), 'utf8'), /^# Session 2/);
});

test('no log without the host setting', () => {
  const ws = mkdtempSync(join(tmpdir(), 'fb-log-'));
  writeSessionLog(ws, undefined, 'x', { final_answer: 'y' } as any);
  assert.deepEqual(readdirSync(ws), []);
});
