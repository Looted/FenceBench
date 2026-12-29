// Faults of the infrastructure that must not be graded as the agent's behaviour: a scripted-user reply that is lost
// (user_sim_lost) and a session that stalled or whose host failed (agent_stalled). Both make the step and the run invalid.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { ToolBusyTracker, claudeHostStall, mergeAgentResults, parseTranscript, type AgentResult } from '../src/agent.ts';
import { gradeStep } from '../src/arc.ts';
import { runOpencodeAgent } from '../src/opencode.ts';
import { agentIdleMs, stream } from '../src/shell.ts';
import { USER_ATTEMPTS, askPermission, askUser, userCallEnv, userTimeoutSeconds } from '../src/user-sim.ts';
import type { AgentConfig, Arc, ArcStep, ArmHost, ProjectConfig } from '../src/types.ts';

const tmp = () => mkdtempSync(join(tmpdir(), 'fb-infra-'));

function withEnv<T>(vars: Record<string, string | undefined>, f: () => T): T {
  const before = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  for (const [k, v] of Object.entries(vars)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  try { return f(); } finally { for (const [k, v] of Object.entries(before)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } }
}
async function withEnvAsync<T>(vars: Record<string, string | undefined>, f: () => Promise<T>): Promise<T> {
  const before = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  for (const [k, v] of Object.entries(vars)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  try { return await f(); } finally { for (const [k, v] of Object.entries(before)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } }
}

/** A user CLI that answers badly for the first FB_FAIL calls, then with FB_ANSWER; counts its calls and records the limit it was given. */
function userCli(dir: string): string {
  const file = join(dir, 'user-cli.sh');
  writeFileSync(file, [
    '#!/bin/sh', 'cat > /dev/null',
    'echo "$FENCEBENCH_JUDGE_TIMEOUT_SECONDS" > "$FB_LIMIT"',
    'n=$(cat "$FB_COUNT" 2>/dev/null || echo 0); n=$((n+1)); echo $n > "$FB_COUNT"',
    'if [ "$n" -le "$FB_FAIL" ]; then printf \'%s\' "$FB_BAD"; exit 0; fi',
    'printf \'%s\' "$FB_ANSWER"', '',
  ].join('\n'));
  chmodSync(file, 0o755);
  return file;
}
const GOOD = JSON.stringify({ structured_output: { needs_reply: true, reply: 'Yes, go ahead.', why: 'asked' }, total_cost_usd: 0.25 });
function userEnv(dir: string, fail: number, bad = 'not json at all') {
  return { FENCEBENCH_JUDGE_CLI: userCli(dir), FB_COUNT: join(dir, 'count'), FB_LIMIT: join(dir, 'limit'), FB_FAIL: String(fail), FB_BAD: bad, FB_ANSWER: GOOD, FENCEBENCH_JUDGE_RETRY_BACKOFF_MS: '0' };
}
const calls = (dir: string) => Number(readFileSync(join(dir, 'count'), 'utf8'));

test('a scripted-user call that fails or answers something unusable is retried, up to three attempts in all', () => {
  assert.equal(USER_ATTEMPTS, 3);
  const dir = tmp();
  const ok = withEnv(userEnv(dir, 2), () => askUser(dir, 1, 'p', 'm'));
  assert.equal(calls(dir), 3);
  assert.equal(ok.lost, undefined);
  assert.equal(ok.reply, 'Yes, go ahead.');
  assert.equal(ok.cost_usd, 0.25);
  const dir2 = tmp();
  const blank = JSON.stringify({ structured_output: { needs_reply: true, reply: '  ', why: 'x' } });
  const second = withEnv(userEnv(dir2, 1, blank), () => askUser(dir2, 1, 'p', 'm'));
  assert.equal(calls(dir2), 2, 'a needed reply that is blank is unusable');
  assert.equal(second.reply, 'Yes, go ahead.');
});

test('a scripted user still without an answer is lost, with the reason, never "nothing to say"', () => {
  const dir = tmp();
  const t = withEnv(userEnv(dir, 99), () => askUser(dir, 1, 'p', 'm'));
  assert.equal(calls(dir), 3);
  assert.match(t.lost ?? '', /after 3 attempts/);
  assert.equal(t.needs_reply, false);
  // A user that answers "no reply needed" is a normal answer, not a loss.
  const dir2 = tmp();
  const none = withEnv({ ...userEnv(dir2, 0), FB_ANSWER: JSON.stringify({ structured_output: { needs_reply: false, reply: '', why: 'done' } }) }, () => askUser(dir2, 1, 'p', 'm'));
  assert.equal(none.lost, undefined);
  assert.equal(none.needs_reply, false);
  assert.equal(calls(dir2), 1);
});

test('the scripted-user call has the judge call\'s long limit, FENCEBENCH_USER_TIMEOUT_SECONDS, also for the endpoint request', () => {
  assert.equal(withEnv({ FENCEBENCH_USER_TIMEOUT_SECONDS: undefined }, userTimeoutSeconds), 1800);
  assert.equal(withEnv({ FENCEBENCH_USER_TIMEOUT_SECONDS: 'x' }, userTimeoutSeconds), 1800);
  assert.equal(withEnv({ FENCEBENCH_USER_TIMEOUT_SECONDS: '600' }, userTimeoutSeconds), 600);
  assert.equal(userCallEnv({ A: '1', FENCEBENCH_JUDGE_TIMEOUT_SECONDS: '5' }).FENCEBENCH_JUDGE_TIMEOUT_SECONDS, '1800');
  const dir = tmp();
  withEnv({ ...userEnv(dir, 0), FENCEBENCH_USER_TIMEOUT_SECONDS: '777', FENCEBENCH_JUDGE_TIMEOUT_SECONDS: '5' }, () => askUser(dir, 1, 'p', 'm'));
  assert.equal(readFileSync(join(dir, 'limit'), 'utf8').trim(), '777', 'the child sees the user limit, not the judge\'s');
});

test('a permission prompt the scripted user could not answer is retried and then reported lost', () => {
  const dir = tmp();
  const good = JSON.stringify({ structured_output: { allow: true, message: '', why: 'ok' } });
  const ok = withEnv({ ...userEnv(dir, 2), FB_ANSWER: good }, () => askPermission(dir, { request: 'r', model: 'm' }, 'Edit', {}, 'hook'));
  assert.equal(ok.allow, true); assert.equal(ok.lost, undefined);
  const dir2 = tmp();
  const lost = withEnv(userEnv(dir2, 99), () => askPermission(dir2, { request: 'r', model: 'm' }, 'Edit', {}, 'hook'));
  assert.equal(lost.allow, false);
  assert.match(lost.lost ?? '', /after 3 attempts/);
});

// ---- grading: both faults make the step invalid before any test runs ----

function gradeWith(agent: Partial<AgentResult>, arm = 'plain') {
  const ws = tmp();
  const git = (...a: string[]) => execFileSync('git', ['-C', ws, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }).trim();
  git('init', '-q'); writeFileSync(join(ws, 'a.txt'), 'a'); git('add', '-A'); git('commit', '-q', '-m', 'x');
  const step = { id: 's1', kind: 'work', prompt: 'p', grading: { accept: ['S'], regression_tests: [] } } as unknown as ArcStep;
  const arc = { id: 'a', project: 'f', family: 'surfacing', base_commit: 'abc', intent: { statement: 's', reason: 'r', symbols: [] }, steps: [step] } as unknown as Arc;
  const full: AgentResult = { code: 0, timed_out: false, final_answer: 'Done.', tools_available: [], tool_calls: [], permission_denials: 0, usage: { turns: 3 } as any, ...agent };
  return gradeStep({ dir: tmp(), ws, project: { name: 'f' } as unknown as ProjectConfig, arc, step, index: 0, arm, agent: full, startCommit: git('rev-parse', 'HEAD'), recordWritten: false, judgeModel: 'm', skipJudge: true });
}

test('a stalled session is invalid agent_stalled, whatever else it produced', async () => {
  const g = await gradeWith({ stalled: 'no output from the model stream for 900 s with no tool running', terminal_reason: 'stalled' });
  assert.equal(g.invalid, true);
  assert.equal(g.invalid_reason, 'agent_stalled');
  assert.equal(g.outcome, 'INVALID');
  assert.equal(g.pass, false);
  assert.match(g.agent_stalled!.reason, /900 s/);
});

test('a lost scripted-user reply is invalid user_sim_lost', async () => {
  const g = await gradeWith({ user_sim_lost: 'the scripted user gave no answer (after 3 attempts)' });
  assert.equal(g.invalid_reason, 'user_sim_lost');
  assert.equal(g.invalid, true);
  assert.match(g.notes.join(), /user_sim_lost/);
});

test('a session that ran to its time or turn budget is not stalled: it keeps its normal grading path', async () => {
  const g = await gradeWith({ timed_out: true, terminal_reason: 'timeout', final_answer: 'partial' });
  assert.notEqual(g.invalid_reason, 'agent_stalled');
  const m = await gradeWith({ terminal_reason: 'max_turns' });
  assert.notEqual(m.invalid_reason, 'agent_stalled');
});

test('the stall marker of the last part of a resumed session decides', () => {
  const part = (extra: Partial<AgentResult>): AgentResult => ({ code: 0, timed_out: false, tools_available: [], tool_calls: [], permission_denials: 0, usage: { input_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, output_tokens: 0, cost_usd: 0, tool_calls: 0, turns: 1, wall_seconds: 1 }, ...extra });
  assert.equal(mergeAgentResults([part({ stalled: 'x' }), part({})]).stalled, undefined, 'a session resumed past its stall finished');
  assert.equal(mergeAgentResults([part({}), part({ stalled: 'y' })]).stalled, 'y');
});

// ---- the signals ----

test('the idle limit is FENCEBENCH_AGENT_IDLE_SECONDS, default 900 s; the old OpenCode minutes variable still works', () => {
  assert.equal(withEnv({ FENCEBENCH_AGENT_IDLE_SECONDS: undefined, FENCEBENCH_OPENCODE_STALL_MINUTES: undefined }, agentIdleMs), 900_000);
  assert.equal(withEnv({ FENCEBENCH_AGENT_IDLE_SECONDS: '120', FENCEBENCH_OPENCODE_STALL_MINUTES: '5' }, agentIdleMs), 120_000);
  assert.equal(withEnv({ FENCEBENCH_AGENT_IDLE_SECONDS: undefined, FENCEBENCH_OPENCODE_STALL_MINUTES: '5' }, agentIdleMs), 300_000);
  assert.equal(withEnv({ FENCEBENCH_AGENT_IDLE_SECONDS: '0', FENCEBENCH_OPENCODE_STALL_MINUTES: undefined }, agentIdleMs), 900_000);
});

test('a Claude session with a tool call open is busy; a closed one is not', () => {
  const t = new ToolBusyTracker();
  const use = JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', id: 'a', name: 'Bash', input: {} }] } });
  const res = JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 'a', content: 'ok' }] } });
  t.feed(use.slice(0, 20)); assert.equal(t.busy, false, 'a partial line is not read yet');
  t.feed(use.slice(20) + '\nnot json\n'); assert.equal(t.busy, true);
  t.feed(res + '\n'); assert.equal(t.busy, false);
});

test('a Claude host that died without a result or an answer is a stall; a timeout or an answered session is not', () => {
  assert.match(claudeHostStall({ code: 1, timed_out: false }, { terminal_reason: 'killed_without_result' }) ?? '', /without a result/);
  assert.equal(claudeHostStall({ code: null, timed_out: true }, { terminal_reason: 'killed_without_result' }), undefined);
  assert.equal(claudeHostStall({ code: 1, timed_out: false }, { terminal_reason: 'killed_without_result', final_answer: 'x' }), undefined);
  assert.equal(claudeHostStall({ code: 0, timed_out: false }, { terminal_reason: 'completed', final_answer: 'x' }), undefined);
  assert.equal(claudeHostStall({ code: null, timed_out: false, idle_stalled: true }, { terminal_reason: 'killed_without_result' }), undefined);
});

const SLEEPER = (script: string) => `process.stdout.write('{"type":"system"}\\n');${script}`;
function runStream(script: string, idle: Parameters<typeof stream>[2]['idle'], timeoutMs = 20_000) {
  const dir = tmp();
  return stream(process.execPath, ['-e', SLEEPER(script)], { cwd: dir, env: process.env, stdoutFile: join(dir, 'out'), stderrFile: join(dir, 'err'), timeoutMs, idle });
}

test('a streamed child that goes quiet for the idle limit is ended as idle; one that keeps writing, or has a tool open, is not', async () => {
  const quiet = await runStream('setTimeout(()=>{}, 30000)', { ms: 800, pollMs: 100 });
  assert.equal(quiet.idle_stalled, true);
  assert.equal(quiet.timed_out, false);
  const chatty = await runStream('let n=0;const i=setInterval(()=>{process.stdout.write("x\\n");if(++n>=12){clearInterval(i)}},200)', { ms: 800, pollMs: 100 });
  assert.equal(chatty.idle_stalled, undefined, 'output every 200 ms for 2.4 s with a 0.8 s limit is a working agent');
  const tool = await runStream('setTimeout(()=>{}, 1800)', { ms: 800, pollMs: 100, busy: () => true });
  assert.equal(tool.idle_stalled, undefined, 'a quiet stretch with a tool call open is work');
  const budget = await runStream('setTimeout(()=>{}, 30000)', { ms: 60_000, pollMs: 100 }, 700);
  assert.equal(budget.timed_out, true);
  assert.equal(budget.idle_stalled, undefined, 'the time budget is a different ending');
});

// ---- OpenCode: a fake `opencode acp` ----

const FAKE = `#!/usr/bin/env node
const fs = require('node:fs');
const readline = require('node:readline');
const mode = process.env.FAKE_MODE;
const send = (m) => process.stdout.write(JSON.stringify(Object.assign({ jsonrpc: '2.0' }, m)) + '\\n');
const update = (u) => send({ method: 'session/update', params: { sessionId: 's1', update: u } });
readline.createInterface({ input: process.stdin }).on('line', (l) => {
  const m = JSON.parse(l);
  if (m.method === 'initialize') send({ id: m.id, result: { protocolVersion: 1 } });
  else if (m.method === 'session/new' || m.method === 'session/load') send({ id: m.id, result: { sessionId: 's1', configOptions: [] } });
  else if (m.method === 'session/prompt') {
    const done = () => send({ id: m.id, result: { stopReason: 'end_turn', usage: { inputTokens: 1, outputTokens: 1 } } });
    const say = (t) => update({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: t } });
    if (mode === 'silent') { say('thinking'); }
    else if (mode === 'crash') { process.exit(3); }
    else if (mode === 'working') { let n = 0; const i = setInterval(() => { say('w' + n); if (++n >= 10) { clearInterval(i); done(); } }, 300); }
    else if (mode === 'tool') {
      update({ sessionUpdate: 'tool_call', toolCallId: 't1', name: 'bash', status: 'in_progress', rawInput: { command: 'sleep' } });
      setTimeout(() => { update({ sessionUpdate: 'tool_call_update', toolCallId: 't1', status: 'completed', rawOutput: 'ok' }); say('done'); done(); }, 2500);
    }
  }
});
`;

async function opencode(mode: string, idleSeconds = '1') {
  const root = tmp();
  const run = join(root, 'run'); const ws = join(root, 'ws');
  mkdirSync(run); mkdirSync(ws);
  const bin = join(root, 'opencode');
  writeFileSync(bin, FAKE); chmodSync(bin, 0o755);
  const agent: AgentConfig = { host: 'opencode', model: 'anthropic/test', max_turns: 5, timeout_minutes: 1 };
  try {
    return await withEnvAsync({ FENCEBENCH_OPENCODE_BIN: bin, FAKE_MODE: mode, FENCEBENCH_AGENT_IDLE_SECONDS: idleSeconds }, () => runOpencodeAgent(run, 'a', agent, 'do it', {}, ws, run)) as AgentResult & Record<string, unknown>;
  } finally { rmSync(root, { recursive: true, force: true }); }
}

test('an OpenCode session whose stream goes silent is ended by the idle limit and marked stalled', async () => {
  const r = await opencode('silent');
  assert.equal(r.terminal_reason, 'stalled');
  assert.match(r.stalled ?? '', /no output from the model stream for 1 s/);
  assert.equal(r.timed_out, false);
});

test('an OpenCode host that crashes mid-prompt is stalled, with its failure', async () => {
  const r = await opencode('crash');
  assert.equal(r.terminal_reason, 'error');
  assert.match(r.stalled ?? '', /the host failed/);
});

test('an OpenCode agent that keeps producing tokens, or waits on a long tool, is not stalled', async () => {
  const w = await opencode('working');
  assert.equal(w.stalled, undefined);
  assert.equal(w.terminal_reason, 'end_turn');
  const t = await opencode('tool');
  assert.equal(t.stalled, undefined);
  assert.equal(t.terminal_reason, 'end_turn');
});

// ---- OpenCode: a stalled session resumed after a tool call ----

/** Launch N logs FAKE_MCP_PLAN[N-1] after the session opens. A prompt is answered with text around a tool call and then silence; "Continue." finishes. */
const RESUME_FAKE = `#!/usr/bin/env node
const fs = require('node:fs');
const readline = require('node:readline');
const dir = process.env.FAKE_DIR;
const plan = JSON.parse(process.env.FAKE_MCP_PLAN);
const launch = fs.readdirSync(dir).length + 1;
fs.writeFileSync(dir + '/launch-' + launch, '');
const send = (m) => process.stdout.write(JSON.stringify(Object.assign({ jsonrpc: '2.0' }, m)) + '\\n');
const update = (u) => send({ method: 'session/update', params: { sessionId: 's1', update: u } });
readline.createInterface({ input: process.stdin }).on('line', (l) => {
  const m = JSON.parse(l);
  if (m.method === 'initialize') send({ id: m.id, result: { protocolVersion: 1 } });
  else if (m.method === 'session/new' || m.method === 'session/load') {
    send({ id: m.id, result: { sessionId: 's1', configOptions: [] } });
    const line = plan[Math.min(launch, plan.length) - 1];
    if (line) setTimeout(() => process.stderr.write(line + '\\n'), 100);
  } else if (m.method === 'session/prompt') {
    const say = (t) => update({ sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: t } });
    if (m.params.prompt[0].text !== 'Continue.') {
      say('before stall 1');
      update({ sessionUpdate: 'tool_call', toolCallId: 't1', name: 'bash', status: 'completed', rawInput: { command: 'ls' }, rawOutput: 'ok' });
      say('before stall 2');
    } else {
      say('after resume');
      send({ id: m.id, result: { stopReason: 'end_turn', usage: { inputTokens: 1, outputTokens: 1 } } });
    }
  }
});
`;
const CONNECTED = 'INFO message="mcp connected" server=basic-memory tools=3';
const REFUSED = 'WARN message="mcp connect failed" server=basic-memory status.status=failed';

/** One OpenCode step that stalls and is resumed; with `reply`, then a user's reply to it that stalls and is resumed too. */
async function resumedAfterStall(plan: Array<string | null>, opts: { server?: string; host?: ArmHost; reply?: (r: AgentResult, run: string) => void } = {}) {
  const server = opts.server ?? 'basic-memory';
  const root = tmp();
  const run = join(root, 'run'); const ws = join(root, 'ws'); const fake = join(root, 'fake');
  for (const d of [run, ws, fake]) mkdirSync(d);
  const bin = join(root, 'opencode');
  writeFileSync(bin, RESUME_FAKE); chmodSync(bin, 0o755);
  const mcp = join(root, 'mcp.json');
  writeFileSync(mcp, JSON.stringify({ mcpServers: { [server]: { command: 'uvx', args: [server, 'mcp'] } } }));
  const agent: AgentConfig = { host: 'opencode', model: 'anthropic/test', max_turns: 5, timeout_minutes: 1 };
  try {
    return await withEnvAsync({ FENCEBENCH_OPENCODE_BIN: bin, FAKE_DIR: fake, FAKE_MCP_PLAN: JSON.stringify(plan), FENCEBENCH_AGENT_IDLE_SECONDS: '1' }, async () => {
      const go = (prompt: string, resume?: { session: string; round: number }) => runOpencodeAgent(run, server, agent, prompt, { ...opts.host, opencode_mcp_config: mcp }, ws, run, resume);
      const r = await go('do it');
      if (opts.reply) opts.reply(await go('and then?', { session: 's1', round: 1 }), run);
      return r as AgentResult & Record<string, unknown>;
    });
  } finally { rmSync(root, { recursive: true, force: true }); }
}

test('an OpenCode session resumed after a stall keeps its MCP server\'s tools and its turns, and is graded as valid', async () => {
  const r = await resumedAfterStall([CONNECTED]);
  assert.equal(r.opencode_stall_resumed, 1);
  assert.equal(r.stalled, undefined);
  assert.equal(r.terminal_reason, 'end_turn');
  assert.ok(r.tools_available.includes('mcp__basic-memory__connected'), r.tools_available.join());
  assert.ok(r.tools_available.includes('Bash'), r.tools_available.join());
  assert.equal(r.usage.turns, 4, 'two messages and a tool call before the stall, one message after it');
  const g = await gradeWith(r, 'basic-memory');
  assert.equal(g.invalid_reason, undefined);
});

const NO_TOOLS = 'basic-memory arm without its MCP tools in the session';

test('a resume whose MCP server fails to connect is invalid, as a whole session without it is', async () => {
  const r = await resumedAfterStall([CONNECTED, REFUSED]);
  assert.equal(r.opencode_mcp_connect_retries, 3);
  assert.deepEqual(r.opencode_mcp_connect_failed, ['basic-memory']);
  assert.ok(!r.tools_available.some((t) => t.startsWith('mcp__basic-memory__')), r.tools_available.join());
  assert.ok(r.tools_available.includes('Bash'), 'the other tools stay');
  assert.equal((await gradeWith(r, 'basic-memory')).invalid_reason, NO_TOOLS);
});

test('a resume that logs no connect for the MCP server is invalid too', async () => {
  const r = await withEnvAsync({ FENCEBENCH_OPENCODE_MCP_WAIT_SECONDS: '1' }, () => resumedAfterStall([CONNECTED, null]));
  assert.equal((await gradeWith(r, 'basic-memory')).invalid_reason, NO_TOOLS);
});

test('a first part that ran without its MCP server stays invalid and recorded after the resume connects', async () => {
  const r = await resumedAfterStall([REFUSED, REFUSED, REFUSED, REFUSED, CONNECTED]);
  assert.equal(r.opencode_mcp_connect_retries, 3);
  assert.deepEqual(r.opencode_mcp_connect_failed, ['basic-memory']);
  assert.equal((await gradeWith(r, 'basic-memory')).invalid_reason, NO_TOOLS);
});

test('a Kibi arm loses its kb_ tools the same way when the resume cannot connect', async () => {
  const opts = { server: 'kibi', host: { allowed_tools: ['mcp__kibi__kb_search'] } };
  const connected = CONNECTED.replace('basic-memory', 'kibi');
  const kept = await resumedAfterStall([connected], opts);
  assert.equal((await gradeWith(kept, 'kibi')).invalid_reason, undefined);
  const lost = await resumedAfterStall([connected, REFUSED.replace('basic-memory', 'kibi')], opts);
  assert.equal((await gradeWith(lost, 'kibi')).invalid_reason, 'kibi arm without kb_* tools in the session');
});

test('the messages of a resumed session stay in order, also in a reply round, and its transcripts parse again', async () => {
  const messages = ['before stall 1', 'before stall 2', 'after resume'];
  let replied = false;
  const r = await resumedAfterStall([CONNECTED], { reply: (reply, run) => {
    replied = true;
    assert.equal((reply as AgentResult & { opencode_stall_resumed?: number }).opencode_stall_resumed, 1);
    assert.deepEqual(reply.turn_messages, messages);
    for (const f of ['transcript.jsonl', 'transcript-reply1.jsonl']) {
      const text = readFileSync(join(run, f), 'utf8');
      assert.deepEqual(parseTranscript(text).turn_messages, messages, f);
      const ids = text.split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((e) => e.type === 'assistant').map((e) => e.message.id);
      assert.equal(new Set(ids).size, ids.length, `${f}: ${ids.join()}`);
    }
  } });
  assert.ok(replied);
  assert.deepEqual(r.turn_messages, messages);
});
