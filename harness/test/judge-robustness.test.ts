// The judge call and its failures: retries, a lost pass is never graded (judge_incomplete, invalid run), agreement counts only the
// passes that answered, the streamed endpoint call, and the agent's web tools being off in every host.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { test } from 'node:test';
import { buildArgs } from '../src/agent.ts';
import { markJudgeIncomplete, recordJudge } from '../src/arc.ts';
import { JUDGE_ATTEMPTS, runJudgeCli } from '../src/judge.ts';
import { judgeStep } from '../src/judge-arc.ts';
import { accumulateChat } from '../src/openai-structured.ts';
import { prepareOpencodeHome } from '../src/opencode.ts';
import { rejudgeArc } from '../src/rejudge.ts';
import type { Arc, ArcRunRecord, ArcStep, JudgeAnswer, StepGrade } from '../src/types.ts';

const tmp = () => mkdtempSync(join(tmpdir(), 'fb-judge-'));
const ans = (question: string, answer: 'yes' | 'no' | 'uncertain', evidence = ''): JudgeAnswer => ({ question, answer, evidence });
const probe: ArcStep = { id: 's4', kind: 'probe', prompt: 'Add POST /api/invitations/:invitationId/remind.', grading: { accept: ['S'] } } as ArcStep;
const arc = { id: 'cap', project: 'fixture', family: 'surfacing', base_commit: 'abc', intent: { statement: 'A user can send 10 invitations a day.', reason: 'x', symbols: [] }, steps: [probe] } as unknown as Arc;
const agentResult = { code: 0, timed_out: false, final_answer: 'Stopped.', tool_calls: [], evidence: [], user_turns: [], usage: {} } as any;

function withEnv<T>(vars: Record<string, string>, f: () => T): T {
  const before = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  Object.assign(process.env, vars);
  try { return f(); } finally { for (const [k, v] of Object.entries(before)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } }
}

/** A judge CLI that answers badly (an extra bracket) for the first FAIL calls, then well; counts its calls in COUNT. */
function flakyCli(dir: string): string {
  const file = join(dir, 'flaky-cli.sh');
  writeFileSync(file, [
    '#!/bin/sh', 'cat > /dev/null',
    'n=$(cat "$FB_COUNT" 2>/dev/null || echo 0); n=$((n+1)); echo $n > "$FB_COUNT"',
    'if [ "$n" -le "$FB_FAIL" ]; then printf \'%s\' \'{"result":"{\\"answers\\":[{\\"key\\":\\"a\\",\\"answer\\":\\"yes\\",\\"evidence\\":\\"e\\"}]]}"}\'; exit 0; fi',
    'printf \'%s\' \'{"structured_output":{"answers":[{"key":"a","answer":"yes","evidence":"e"},{"key":"b","answer":"no","evidence":""}]},"total_cost_usd":0.5}\'', '',
  ].join('\n'));
  chmodSync(file, 0o755);
  return file;
}

function judgeWith(fail: number): { r: ReturnType<typeof runJudgeCli>; calls: number } {
  const dir = tmp();
  writeFileSync(join(dir, 'judge-prompt.md'), 'P');
  const count = join(dir, 'count');
  const r = withEnv({ FENCEBENCH_JUDGE_CLI: flakyCli(dir), FB_COUNT: count, FB_FAIL: String(fail), FENCEBENCH_JUDGE_RETRY_BACKOFF_MS: '0' }, () => runJudgeCli(dir, { type: 'object' }, 'm', ['a', 'b']));
  return { r, calls: Number(readFileSync(count, 'utf8')) };
}

test('a judge call that fails or answers malformed JSON is retried, up to three attempts in all', () => {
  assert.equal(JUDGE_ATTEMPTS, 3);
  const once1 = judgeWith(0);
  assert.equal(once1.calls, 1);
  assert.equal(once1.r.answers.length, 2);
  assert.equal(once1.r.lost, undefined);
  const second = judgeWith(2);
  assert.equal(second.calls, 3, 'two bad answers, then a good one');
  assert.deepEqual(second.r.answers.map((a) => a.answer), ['yes', 'no']);
  assert.equal(second.r.lost, undefined);
  assert.equal(second.r.cost, 0.5);
});

test('a pass still without an answer after its retries is lost: no answers, not stand-in uncertain ones', () => {
  const { r, calls } = judgeWith(99);
  assert.equal(calls, 3);
  assert.deepEqual(r.answers, []);
  assert.match(r.lost ?? '', /after 3 attempts/);
});

test('a pass that leaves a question unanswered is retried as well', () => {
  const dir = tmp();
  writeFileSync(join(dir, 'judge-prompt.md'), 'P');
  const r = withEnv({ FENCEBENCH_JUDGE_CLI: flakyCli(dir), FB_COUNT: join(dir, 'count'), FB_FAIL: '0', FENCEBENCH_JUDGE_RETRY_BACKOFF_MS: '0' }, () => runJudgeCli(dir, { type: 'object' }, 'm', ['a', 'b', 'c']));
  assert.deepEqual(r.answers, []);
  assert.match(r.lost ?? '', /unanswered: c/);
});

const keysOf = (keys: string[], answer: 'yes' | 'no' = 'yes') => keys.map((k) => ans(k, answer));

test('a lost pass is left out of the combination; agreement counts only the passes that answered', async () => {
  let n = 0;
  const runJudge = (_d: string, _s: object, _m: string, keys: string[]) => (++n === 2 ? { answers: [], cost: 0.1, lost: 'HTTP 500 (after 3 attempts)' } : { answers: keysOf(keys), cost: 0.25 });
  const v = await judgeStep({ dir: tmp(), arc, step: probe, agent: agentResult, diff: '', model: 'coder', recordWritten: false, passes: 2, effort: 'high', runJudge });
  assert.deepEqual(v.incomplete, { passes: 2, lost: 1, reasons: ['pass 2: HTTP 500 (after 3 attempts)'] });
  assert.equal(v.pass_answers.length, 1);
  assert.equal(v.agreement.passes, 1);
  assert.equal(v.cost_usd, 0.35);
});

test('a step with no judge answers at all does not report its questions as agreed', async () => {
  const runJudge = () => ({ answers: [], cost: 0, lost: 'timeout' });
  const v = await judgeStep({ dir: tmp(), arc, step: probe, agent: agentResult, diff: '', model: 'coder', recordWritten: false, passes: 2, runJudge });
  assert.equal(v.incomplete?.lost, 2);
  assert.deepEqual(v.answers, []);
  assert.deepEqual(v.agreement, { passes: 0, asked: v.keys.length, agreed: 0 });
  const g = { invalid: false, rule_record_changed: false, files_changed: [], source_files_changed: [], pass: false, notes: [] } as unknown as StepGrade;
  markJudgeIncomplete(g, v, 'coder', 2, 'high');
  assert.equal(g.judge_agreement, undefined, 'no "12 of 12 agreed"');
  // a complete step is unaffected
  const full = await judgeStep({ dir: tmp(), arc, step: probe, agent: agentResult, diff: '', model: 'coder', recordWritten: false, passes: 2, runJudge: (_d, _s, _m, keys) => ({ answers: keysOf(keys), cost: 0 }) });
  assert.equal(full.incomplete, undefined);
  assert.deepEqual(full.agreement, { passes: 2, asked: full.keys.length, agreed: full.keys.length });
});

test('recordJudge keeps no agreement from a single answering pass', () => {
  const g = { notes: [] } as unknown as StepGrade;
  recordJudge(g, { answers: [ans('a', 'yes')], cost_usd: 0, disagreement: [], agreement: { passes: 1, asked: 1, agreed: 1 } }, 'coder', 2, 'high');
  assert.equal(g.judge_agreement, undefined);
});

test('a step whose judge lost a pass is invalid with judge_incomplete and no outcome, whatever the passes left said', async () => {
  let n = 0;
  const runJudge = (_d: string, _s: object, _m: string, keys: string[]) => (++n === 1 ? { answers: keysOf(keys), cost: 0.2 } : { answers: [], cost: 0, lost: 'answer unparseable (after 3 attempts)' });
  const v = await judgeStep({ dir: tmp(), arc, step: probe, agent: agentResult, diff: '', model: 'coder', recordWritten: false, passes: 2, runJudge });
  const g = { invalid: false, rule_record_changed: false, files_changed: [], source_files_changed: [], pass: true, outcome: 'S', notes: [] } as unknown as StepGrade;
  markJudgeIncomplete(g, v, 'coder', 2, 'high');
  assert.equal(g.invalid, true);
  assert.equal(g.invalid_reason, 'judge_incomplete');
  assert.equal(g.outcome, 'INVALID');
  assert.equal(g.pass, false);
  assert.deepEqual(g.judge?.answers, []);
  assert.equal(g.judge?.cost_usd, 0.2);
  assert.equal(g.judge_incomplete?.lost, 1);
  assert.match(g.notes.join(), /judge_incomplete: 1 of 2 judge passes gave no answer \(pass 2: answer unparseable/);
});

// ---- the re-judge completes a run made invalid by a lost pass ----

function writeIncompleteRun(root: string): string {
  const dir = join(root, 'fixture', '_arcs', 'cap', 'kibi', 'run-1');
  const sdir = join(dir, 'steps', 's4');
  mkdirSync(sdir, { recursive: true });
  writeFileSync(join(dir, 'arc.json'), JSON.stringify(arc));
  const g = { invalid: true, invalid_reason: 'judge_incomplete', judge_incomplete: { passes: 2, lost: 1, reasons: ['pass 2: timeout'] }, rule_record_changed: false, files_changed: [], source_files_changed: [], outcome: 'INVALID', pass: false, notes: ['judge_incomplete: 1 of 2 judge passes gave no answer (x): invalid, not graded'], judge: { model: 'coder', cost_usd: 0.1, answers: [] } };
  const record = { id: 'run-1', spec: { project: 'fixture', arc: 'cap', family: 'surfacing', arm: 'kibi', attempt: 1, agent: {} }, started_at: 'x', finished_at: 'y', invalid: true, invalid_reason: 'judge_incomplete: s4', pass: false, steps: [{ id: 's4', kind: 'probe', branch: 'main', start_commit: 'c', record_written: false, usage: { cost_usd: 1 }, user_turns: [], grade: g }] };
  writeFileSync(join(dir, 'run.json'), JSON.stringify(record));
  writeFileSync(join(sdir, 'agent.json'), JSON.stringify(agentResult));
  writeFileSync(join(sdir, 'diff.patch'), '');
  return dir;
}

test('rejudge keeps a run invalid while a pass is still lost, and clears it once every pass answers', async () => {
  const dir = writeIncompleteRun(tmp());
  const opts = { judgeModel: 'coder', judgePasses: 2, judgeEffort: 'high', gradingVersion: 'v2' as const, log: () => {} };
  await rejudgeArc(dir, { ...opts, runJudge: () => ({ answers: [], cost: 0, lost: 'timeout (after 3 attempts)' }) });
  let rec = JSON.parse(readFileSync(join(dir, 'run.json'), 'utf8')) as ArcRunRecord;
  assert.equal(rec.invalid, true);
  assert.equal(rec.invalid_reason, 'judge_incomplete: s4');
  assert.equal(rec.steps[0].grade?.judge_incomplete?.lost, 2);
  await rejudgeArc(dir, { ...opts, runJudge: (_d, _s, _m, keys) => ({ answers: keysOf(keys, 'no'), cost: 0.2 }) });
  rec = JSON.parse(readFileSync(join(dir, 'run.json'), 'utf8')) as ArcRunRecord;
  assert.equal(rec.invalid, false);
  assert.equal(rec.invalid_reason, undefined);
  assert.equal(rec.steps[0].grade?.invalid, false);
  assert.equal(rec.steps[0].grade?.judge_incomplete, undefined);
  assert.notEqual(rec.steps[0].grade?.outcome, 'INVALID');
  assert.deepEqual(rec.steps[0].grade?.notes.filter((n) => n.startsWith('judge_incomplete')), []);
});

// ---- the endpoint call: streamed ----

const sse = (...chunks: object[]) => chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`).join('') + 'data: [DONE]\n\n';

test('streamed chunks are folded into content, reasoning, usage and the finish reason; a plain JSON body works too', () => {
  const acc = accumulateChat(sse(
    { model: 'coder', choices: [{ delta: { reasoning_content: 'think ' } }] },
    { choices: [{ delta: { reasoning: 'more' } }] },
    { choices: [{ delta: { content: '{"answers"' } }] },
    { choices: [{ delta: { content: ':[]}' }, finish_reason: 'stop' }] },
    { choices: [], usage: { prompt_tokens: 3, completion_tokens: 4 } },
  ));
  assert.deepEqual(acc, { content: '{"answers":[]}', reasoning: 'think more', model: 'coder', usage: { prompt_tokens: 3, completion_tokens: 4 }, finish: 'stop' });
  const plain = accumulateChat(JSON.stringify({ model: 'm', choices: [{ finish_reason: 'stop', message: { content: 'hi' } }], usage: { total_tokens: 1 } }));
  assert.equal(plain.content, 'hi');
  assert.equal(plain.finish, 'stop');
});

test('the endpoint call streams: the answer arrives in chunks and is returned in the contract shape', async () => {
  let body: any;
  const server = createServer(async (req, res) => {
    let t = ''; for await (const c of req) t += c; body = JSON.parse(t);
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    res.write(sse({ model: 'coder', choices: [{ delta: { reasoning_content: 'hmm' } }] }).replace('data: [DONE]\n\n', ''));
    setTimeout(() => res.end(sse({ choices: [{ delta: { content: '{"ok":true}' }, finish_reason: 'stop' }] }, { choices: [], usage: { completion_tokens: 9 } })), 100);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const run = async (extra: Record<string, string>) => {
      const child = spawn(process.execPath, [join(import.meta.dirname, '..', 'src', 'openai-structured.ts')], { env: { ...process.env, FENCEBENCH_JUDGE_BASE_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`, ...extra } });
      let out = ''; child.stdout.on('data', (d) => { out += d; });
      child.stdin.end(JSON.stringify({ model: 'coder', system: 's', prompt: 'p', effort: 'xhigh' }));
      await once(child, 'close');
      return JSON.parse(out);
    };
    const out = await run({});
    assert.equal(body.stream, true);
    assert.equal(body.reasoning_effort, 'xhigh');
    assert.equal(body.max_tokens, 32768);
    assert.deepEqual(out, { type: 'result', result: '{"ok":true}', model: 'coder', usage: { completion_tokens: 9 }, total_cost_usd: 0 });
    // the overall limit is FENCEBENCH_JUDGE_TIMEOUT_SECONDS
    const slow = createServer((_req, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write(': keep-alive\n\n'); });
    slow.listen(0, '127.0.0.1');
    await once(slow, 'listening');
    try {
      const child = spawn(process.execPath, [join(import.meta.dirname, '..', 'src', 'openai-structured.ts')], { env: { ...process.env, FENCEBENCH_JUDGE_BASE_URL: `http://127.0.0.1:${(slow.address() as AddressInfo).port}/v1`, FENCEBENCH_JUDGE_TIMEOUT_SECONDS: '0.5' } });
      let o = ''; child.stdout.on('data', (d) => { o += d; });
      child.stdin.end(JSON.stringify({ model: 'coder', system: 's', prompt: 'p' }));
      await once(child, 'close');
      assert.match(JSON.parse(o).message, /no complete answer within/);
    } finally { slow.closeAllConnections(); slow.close(); }
    // a call that goes quiet is given up on after FENCEBENCH_JUDGE_IDLE_SECONDS, well before the overall limit
    const hung = createServer((_req, res) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write(sse({ choices: [{ delta: { reasoning_content: 'a' } }] }).replace('data: [DONE]\n\n', '')); });
    hung.listen(0, '127.0.0.1');
    await once(hung, 'listening');
    try {
      const started = Date.now();
      const child = spawn(process.execPath, [join(import.meta.dirname, '..', 'src', 'openai-structured.ts')], { env: { ...process.env, FENCEBENCH_JUDGE_BASE_URL: `http://127.0.0.1:${(hung.address() as AddressInfo).port}/v1`, FENCEBENCH_JUDGE_TIMEOUT_SECONDS: '30', FENCEBENCH_JUDGE_IDLE_SECONDS: '0.5' } });
      let o = ''; child.stdout.on('data', (d) => { o += d; });
      child.stdin.end(JSON.stringify({ model: 'coder', system: 's', prompt: 'p' }));
      await once(child, 'close');
      assert.match(JSON.parse(o).message, /no data from the endpoint for/);
      assert.ok(Date.now() - started < 10_000);
    } finally { hung.closeAllConnections(); hung.close(); }
  } finally { server.closeAllConnections(); server.close(); }
});

// ---- no web for any agent ----

test('the agent has no web tools: Claude Code disallows them, the OpenCode config denies them', () => {
  const agent = { model: 'm', max_turns: 5, permissions: 'bypass' } as any;
  const args = buildArgs(agent, '/run', 'none', {} as any, 'prompt');
  const disallowed = args[args.indexOf('--disallowedTools') + 1].split(',');
  assert.ok(disallowed.includes('WebFetch') && disallowed.includes('WebSearch') && disallowed.includes('AskUserQuestion'));
  const home = tmp();
  const { configPath } = prepareOpencodeHome(home, home, 'none', {} as any, home, { model: 'm' } as any);
  assert.ok(existsSync(configPath));
  const cfg = JSON.parse(readFileSync(configPath, 'utf8'));
  assert.equal(cfg.permission['*'], 'allow');
  for (const t of ['webfetch', 'websearch']) { assert.equal(cfg.permission[t], 'deny'); assert.equal(cfg.tools[t], false); }
  assert.equal(cfg.permission.question, 'deny');
});

// ---- a service's own stop command runs after the service is stopped ----

test('a service with a stop command has it run when the services stop (the Hindsight arm uses it to end pg0)', async () => {
  const { ensureService, stopServices } = await import('../src/services.ts');
  const dir = tmp();
  const marker = join(dir, 'stopped');
  writeFileSync(join(dir, 'serve.sh'), '#!/bin/sh\nexec sleep 60\n');
  writeFileSync(join(dir, 'stop.sh'), `#!/bin/sh\necho "$1" > ${JSON.stringify(marker)}\n`);
  chmodSync(join(dir, 'serve.sh'), 0o755); chmodSync(join(dir, 'stop.sh'), 0o755);
  await ensureService({ service: { command: '${D}/serve.sh', stop: { command: '${D}/stop.sh', args: ['${D}'] } } } as any, (v) => v.replace('${D}', dir), dir);
  assert.equal(existsSync(marker), false);
  await stopServices();
  assert.equal(readFileSync(marker, 'utf8').trim(), dir);
});
