/**
 * Mistral Vibe as the agent under test, driven over the Agent Client Protocol (ACP, JSON-RPC over stdio) through
 * `vibe-acp`. Each session gets its own Vibe home (VIBE_HOME) holding only the operator's API key, so no user
 * config, plugin, skill, MCP server or AGENTS.md of the operator leaks into the agent; the arm's Vibe plugins and MCP
 * servers are the only additions.
 *
 * The session is written to `transcript*.jsonl` in the stream-json shape the rest of the harness reads (tool names
 * mapped to their canonical names: bash → Bash, read_file → Read, ...), so grading, the judge and the surfacing
 * measure treat both hosts alike. The raw ACP traffic is kept beside it as `acp*.jsonl`.
 */
import { spawn } from 'node:child_process';
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, isAbsolute, join } from 'node:path';
import { createInterface } from 'node:readline';
import { ARMS_DIR } from './config.ts';
import { hostPathPrepend, parseTranscript, type AgentResult } from './agent.ts';
import type { AgentConfig, ArmHost } from './types.ts';
import { expandHostValue } from './workspace.ts';
import { priceTokens } from './pricing.ts';
import { sh } from './shell.ts';
import { KIBI_TELEMETRY_ENV, withKibiTelemetry } from './telemetry.ts';
import { redactText } from './arm-secrets.ts';

const HOST_ONLY_ENV = /^(CLAUDECODE|CLAUDE_CODE_\w+|CLAUDE_CONFIG_DIR|CLAUDE_COWORK_\w+|CLAUDE_MEMORY_STORES|CLAUDE_ADDITIONAL_DIRECTORIES|CCR_\w+|VIBE_\w+|MISTRAL_API_KEY)$/;

/** Vibe's built-in tool names → the canonical names the harness reads (Claude Code's). */
const TOOL_NAMES: Record<string, string> = {
  bash: 'Bash', read_file: 'Read', grep: 'Grep', glob: 'Glob', find: 'Glob', edit: 'Edit', search_replace: 'Edit',
  write_file: 'Write', skill: 'Skill', todo: 'TodoWrite', task: 'Task', web_fetch: 'WebFetch', web_search: 'WebSearch',
};

/** A Vibe tool name as the harness names it: built-ins by TOOL_NAMES, MCP tools (`mcp_<server>.<tool>`, `<server>.<tool>`) as `mcp__<server>__<tool>`. */
export function canonicalToolName(vibeName: string): string {
  const name = vibeName.replace(/^file_system\./, '');
  if (TOOL_NAMES[name]) return TOOL_NAMES[name];
  const m = /^(?:mcp_)?([^.]+)\.(.+)$/.exec(name);
  if (m) return `mcp__${m[1]}__${m[2]}`;
  return name;
}

/** Vibe serializes tool inputs with camelCase aliases (`filePath`, `oldString`); the harness reads Claude Code's snake_case (`file_path`). */
export function snakeKeys(input: unknown): any {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return input ?? {};
  return Object.fromEntries(Object.entries(input).map(([k, v]) => [k.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase()), v]));
}

/** Where the operator's Vibe key lives: `$VIBE_HOME/.env` (or `~/.vibe/.env`). Only that file is copied. */
function operatorVibeHome(): string {
  return process.env.FENCEBENCH_OPERATOR_VIBE_HOME ?? process.env.VIBE_HOME ?? join(homedir(), '.vibe');
}

const tomlStr = (s: string) => JSON.stringify(s);

interface PluginInfo { name: string; dir: string; hooks: Record<string, string> }

/** Hook name → Vibe hook type, from a plugin's `ai.mistral.vibe/hooks.toml` (names and types only). */
function pluginHooks(dir: string): Record<string, string> {
  const f = join(dir, 'ai.mistral.vibe', 'hooks.toml');
  if (!existsSync(f)) return {};
  const out: Record<string, string> = {};
  for (const block of readFileSync(f, 'utf8').split(/^\[\[hooks\]\]\s*$/m).slice(1)) {
    const name = /^name\s*=\s*"([^"]+)"/m.exec(block)?.[1];
    const type = /^type\s*=\s*"([^"]+)"/m.exec(block)?.[1];
    if (name && type) out[name] = type;
  }
  return out;
}

/** A fresh Vibe home for one session: the operator's key, the arm's plugins (enabled), the workspace trusted, auto-approval. */
export function prepareVibeHome(home: string, ws: string, arm: string, host: ArmHost, hostDir: string, agent?: AgentConfig): PluginInfo[] {
  mkdirSync(join(home, 'plugins'), { recursive: true });
  const env = join(operatorVibeHome(), '.env');
  if (existsSync(env)) cpSync(env, join(home, '.env'));
  const plugins: PluginInfo[] = [];
  for (const p of host.vibe_plugin_dirs ?? []) {
    const expanded = expandHostValue(p, hostDir, arm);
    const src = isAbsolute(expanded) ? expanded : join(ARMS_DIR, arm, expanded);
    if (!existsSync(src)) throw new Error(`vibe plugin directory not found: ${src}`);
    let name = basename(src);
    try { name = JSON.parse(readFileSync(join(src, 'plugin.json'), 'utf8')).name ?? name; } catch { /* a plugin without plugin.json keeps its directory name */ }
    // User scope: the session's Vibe home. Project scope: `<workspace>/.vibe/plugins`, kept out of Git through the
    // repository's own exclude file so the agent's diff and commits never contain it. Vibe 3.2 starts a plugin's stdio
    // MCP servers in the plugin's own folder and offers them no MCP roots, so a server that finds its project by
    // walking up from its folder (Kibi's) reaches the workspace only from project scope.
    const project = host.vibe_plugin_scope === 'project';
    const dest = project ? join(ws, '.vibe', 'plugins', name) : join(home, 'plugins', name);
    cpSync(src, dest, { recursive: true });
    if (project) {
      const exclude = join(ws, '.git', 'info', 'exclude');
      const cur = existsSync(exclude) ? readFileSync(exclude, 'utf8') : '';
      if (!/^\/\.vibe\/$/m.test(cur)) { mkdirSync(join(ws, '.git', 'info'), { recursive: true }); writeFileSync(exclude, cur + (cur.endsWith('\n') || !cur ? '' : '\n') + '/.vibe/\n'); }
    }
    plugins.push({ name, dir: dest, hooks: pluginHooks(dest) });
  }
  const lines = [
    '# Written by fencebench for one agent session.',
    'default_approval_policy = "auto-approve"',
    // The operator's Mistral account connectors (GitHub, web search, ...) would reach the agent through the key; none do.
    'enable_connectors = false',
    'enable_telemetry = false',
    `enabled_plugins = [${plugins.map((p) => tomlStr(p.name)).join(', ')}]`,
  ];
  // Vibe's own log (logs/vibe.log in the session's home), for diagnosing a stuck session.
  if (process.env.FENCEBENCH_VIBE_LOG_LEVEL) lines.push(`log_level = ${tomlStr(process.env.FENCEBENCH_VIBE_LOG_LEVEL)}`);
  // Model and thinking level are set here rather than with session/set_config_option, which writes the config file
  // mid-session and was seen to hang.
  if (agent) {
    lines.push(`active_model = ${tomlStr(agent.model)}`, '', '[[models]]', `alias = ${tomlStr(agent.model)}`);
    if (agent.effort) lines.push(`thinking = ${tomlStr(agent.effort)}`);
  }
  writeFileSync(join(home, 'config.toml'), lines.join('\n') + '\n');
  writeFileSync(join(home, 'trusted_folders.toml'), `trusted = [${tomlStr(ws)}]\nuntrusted = []\n`);
  writeFileSync(join(home, 'plugins.json'), JSON.stringify(plugins, null, 2));
  return plugins;
}

/** The arm's MCP configuration file (Claude Code's `{ mcpServers: { name: { command, args, env } | { type: 'http', url } } }`) as ACP `mcpServers`. */
export function acpMcpServers(file: string | undefined): any[] {
  if (!file || !existsSync(file)) return [];
  const cfg = JSON.parse(readFileSync(file, 'utf8'));
  return Object.entries<any>(cfg.mcpServers ?? {}).map(([name, s]) => {
    if (s.type === 'http' || s.type === 'streamable-http' || (s.url && !s.command)) {
      return { type: 'http', name, url: s.url, headers: Object.entries<string>(s.headers ?? {}).map(([n, value]) => ({ name: n, value })) };
    }
    return { name, command: s.command, args: s.args ?? [], env: Object.entries<string>({ ...(s.env ?? {}), ...KIBI_TELEMETRY_ENV }).map(([n, value]) => ({ name: n, value: String(value) })) };
  });
}

function vibeEnv(home: string, arm: string, host: ArmHost, hostDir: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(process.env)) if (!HOST_ONLY_ENV.test(k)) env[k] = v;
  env.VIBE_HOME = home;
  const prepend = hostPathPrepend(host, hostDir);
  if (prepend.length > 0) env.PATH = [...prepend, env.PATH ?? ''].join(':');
  for (const [k, v] of Object.entries(host.env ?? {})) env[k] = expandHostValue(v, hostDir, arm);
  return withKibiTelemetry(env);
}

/** Text of ACP content blocks (or tool-call content entries). */
function contentText(content: any): string {
  if (!content) return '';
  const items = Array.isArray(content) ? content : [content];
  return items.map((c: any) => c?.content?.text ?? c?.text ?? (c?.type === 'diff' ? `diff ${c.path ?? ''}` : '')).filter(Boolean).join('');
}

/** The last result event's cumulative usage of an earlier part of the same session (the previous transcript). */
const previousTranscript = (round: number) => (round <= 1 ? 'transcript.jsonl' : `transcript-reply${round - 1}.jsonl`);

function previousCumulative(dir: string, prev: string): { input: number; output: number; cached: number; cost: number } {
  const zero = { input: 0, output: 0, cached: 0, cost: 0 };
  if (!existsSync(join(dir, prev))) return zero;
  for (const line of readFileSync(join(dir, prev), 'utf8').trim().split('\n').reverse()) {
    try { const ev = JSON.parse(line); if (ev.type === 'result' && ev.vibe_cumulative) return ev.vibe_cumulative; } catch { /* skip */ }
  }
  return zero;
}

/**
 * One Vibe session (or resumption). Vibe 3.2 was seen to go silent right after a prompt now and then (no update, no
 * model call, no child process, for the whole timeout); such a session that had not called a tool yet changed
 * nothing, so it is run again once from scratch. The stalled attempt's files are kept with a `.stalled` suffix.
 */
export async function runVibeAgent(dir: string, arm: string, agent: AgentConfig, prompt: string, host: ArmHost, ws: string, hostDir: string, resume?: { session: string; round: number }): Promise<AgentResult> {
  const first = await runVibeAttempt(dir, arm, agent, prompt, host, ws, hostDir, resume);
  if (first.terminal_reason === 'stalled' && first.tool_calls.length > 0 && first.session_id) return resumeStalled(dir, arm, agent, host, ws, hostDir, resume, first);
  // A setup request that never answered ends as an error before any tool ran: the same case.
  if (!['stalled', 'error'].includes(first.terminal_reason ?? '') || first.tool_calls.length > 0) return first;
  const sfx = resume ? `-reply${resume.round}` : '';
  for (const f of [`transcript${sfx}.jsonl`, `acp${sfx}.jsonl`, `agent-stderr${sfx}.log`]) if (existsSync(join(dir, f))) renameSync(join(dir, f), join(dir, f + '.stalled'));
  if (!resume) {
    const home = join(dir, 'vibe-home');
    // Vibe stores its plugin packages read-only.
    sh(`chmod -R u+w ${JSON.stringify(home)} 2>/dev/null; rm -rf ${JSON.stringify(home)} ${JSON.stringify(join(dir, 'vibe-journal'))}`, { quiet: true });
  }
  const second = await runVibeAttempt(dir, arm, agent, prompt, host, ws, hostDir, resume);
  second.usage.wall_seconds += first.usage.wall_seconds;
  return { ...second, vibe_stall_retries: 1 } as AgentResult;
}

/**
 * A session that went silent after it had started working: resumed once in a fresh vibe-acp (session/load) with the
 * neutral prompt "Continue.", and the two parts written as one transcript, so the rest of the harness (and a later
 * scripted-user round) sees a single part. Recorded as `vibe_stall_resumed`.
 */
async function resumeStalled(dir: string, arm: string, agent: AgentConfig, host: ArmHost, ws: string, hostDir: string, resume: { session: string; round: number } | undefined, first: AgentResult): Promise<AgentResult> {
  const sfx = resume ? `-reply${resume.round}` : '';
  const main = `transcript${sfx}.jsonl`;
  const more = await runVibeAttempt(dir, arm, agent, 'Continue.', host, ws, hostDir, { session: first.session_id!, round: 0 }, { sfx: `${sfx}-stall`, prev: main });
  const lines = (f: string) => readFileSync(join(dir, f), 'utf8').split('\n').filter((l) => l.trim());
  const type = (l: string) => { try { const e = JSON.parse(l); return e.type === 'result' ? 'result' : e.subtype === 'init' ? 'init' : 'event'; } catch { return 'bad'; } };
  const combined = [...lines(main).filter((l) => type(l) !== 'result'), ...lines(`transcript${sfx}-stall.jsonl`).filter((l) => type(l) !== 'init')];
  writeFileSync(join(dir, main), combined.join('\n') + '\n');
  const parsed = parseTranscript(readFileSync(join(dir, main), 'utf8'));
  parsed.tools_available = more.tools_available.length ? more.tools_available : first.tools_available;
  parsed.usage.wall_seconds = first.usage.wall_seconds + more.usage.wall_seconds;
  if (more.usage.cost_estimated || first.usage.cost_estimated) parsed.usage.cost_estimated = true;
  delete parsed.usage.cost_mismatch;
  return { ...more, ...parsed, session_id: first.session_id, timed_out: more.timed_out, vibe_stall_resumed: 1 } as AgentResult;
}

async function runVibeAttempt(dir: string, arm: string, agent: AgentConfig, prompt: string, host: ArmHost, ws: string, hostDir: string, resume?: { session: string; round: number }, files?: { sfx: string; prev: string }): Promise<AgentResult> {
  const sfx = files?.sfx ?? (resume ? `-reply${resume.round}` : '');
  const home = join(dir, 'vibe-home');
  const plugins = resume && existsSync(join(home, 'plugins.json')) ? JSON.parse(readFileSync(join(home, 'plugins.json'), 'utf8')) as PluginInfo[] : prepareVibeHome(home, ws, arm, host, hostDir, agent);
  const hookTypes: Record<string, string> = Object.assign({}, ...plugins.map((p) => p.hooks));
  const env = vibeEnv(home, arm, host, hostDir);
  // Vibe starts stdio servers with the environment listed for them, not its own: the arm's credentials are listed too.
  const secrets = (host.secret_env ?? []).filter((n) => env[n]).map((name) => ({ name, value: env[name]! }));
  const mcpServers = acpMcpServers(host.mcp_config ? expandHostValue(host.mcp_config, hostDir, arm) : undefined)
    .map((s) => (s.command ? { ...s, env: [...s.env, ...secrets] } : s));
  const cmd = process.env.FENCEBENCH_VIBE_ACP ?? 'vibe-acp';
  const transcriptFile = join(dir, `transcript${sfx}.jsonl`);
  const acpFile = join(dir, `acp${sfx}.jsonl`);
  const stderrFile = join(dir, `agent-stderr${sfx}.log`);
  writeFileSync(transcriptFile, ''); writeFileSync(acpFile, ''); writeFileSync(stderrFile, '');
  writeFileSync(join(dir, `agent-command${sfx}.json`), JSON.stringify({ cmd, host: 'vibe', model: agent.model, thinking: agent.effort, max_turns: agent.max_turns, plugins: plugins.map((p) => p.name), mcp_servers: mcpServers.map((s) => s.name), env_overrides: host.env ?? {} }, null, 2));
  const emit = (ev: unknown) => appendFileSync(transcriptFile, JSON.stringify(ev) + '\n');

  const start = Date.now();
  // The whole session journal, kept beside the session (see snapshotJournal).
  const journalArchive = join(dir, 'vibe-journal');
  const journalCopier = setInterval(() => snapshotJournal(home, journalArchive), 1000);
  const child = spawn(cmd, [], { cwd: ws, env, stdio: ['pipe', 'pipe', 'pipe'] });
  child.stderr.on('data', (d) => appendFileSync(stderrFile, d));
  let nextId = 0;
  const pending = new Map<number, { res: (v: any) => void; rej: (e: any) => void }>();
  const write = (msg: object) => { appendFileSync(acpFile, redactText(JSON.stringify({ dir: 'out', ...msg })) + '\n'); child.stdin.write(JSON.stringify(msg) + '\n'); };
  // Setup requests answer in seconds; one that does not is a stuck agent, not a long session.
  const request = (method: string, params: object, timeoutMs?: number) => new Promise<any>((res, rej) => {
    const id = ++nextId;
    const t = timeoutMs ? setTimeout(() => { if (pending.delete(id)) rej(new Error(`${method}: no answer in ${timeoutMs / 1000}s`)); }, timeoutMs) : undefined;
    pending.set(id, { res: (v) => { clearTimeout(t); res(v); }, rej: (e) => { clearTimeout(t); rej(e); } });
    write({ jsonrpc: '2.0', id, method, params });
  });
  let exited = false;
  const exitPromise = new Promise<number | null>((r) => child.on('close', (code) => { exited = true; for (const p of pending.values()) p.rej(new Error(`vibe-acp exited (${code})`)); pending.clear(); r(code); }));

  // Session state, rebuilt into stream-json events.
  let sessionId = resume?.session;
  let replaying = false;
  let turn = 0; let msgSeq = 0;
  let text = ''; let lastText = '';
  const tools = new Map<string, { name: string; input: any; out: string; done: boolean }>();
  let lastToolName = '';
  let usageMeta: any = {}; let costNow = 0; let costBase: number | undefined;
  let permissionRequests = 0;
  const flushText = () => {
    if (!text.trim()) { text = ''; return; }
    emit({ type: 'assistant', message: { id: `vibe-msg-${++msgSeq}`, model: agent.model, content: [{ type: 'text', text }] } });
    lastText = text; text = ''; turn += 1;
  };
  const onUpdate = (u: any) => {
    const kind = u?.sessionUpdate;
    if (kind === 'usage_update') { usageMeta = u._meta ?? usageMeta; const c = Number(u.cost?.amount ?? 0); costNow = c; if (costBase === undefined) costBase = c; return; }
    if (replaying) return;
    if (kind === 'agent_message_chunk') { text += contentText(u.content); return; }
    if (kind === 'agent_thought_chunk') {
      const t = contentText(u.content);
      const m = /^\[([^\]]+)\] ([\s\S]*)$/.exec(t);
      if (m && hookTypes[m[1]]) {
        const type = hookTypes[m[1]];
        const hookName = type === 'session_start' ? 'SessionStart:startup' : type === 'pre_agent' ? 'UserPromptSubmit' : type === 'post_tool' ? `PostToolUse:${lastToolName}` : type === 'pre_tool' ? `PreToolUse:${lastToolName}` : type;
        emit({ type: 'system', subtype: 'hook_response', hook_name: hookName, vibe_hook: m[1], output: JSON.stringify({ additionalContext: m[2] }) });
      }
      return;
    }
    if (kind === 'tool_call' || kind === 'tool_call_update') {
      const id = String(u.toolCallId);
      let t = tools.get(id);
      if (!t) {
        flushText();
        const vibeName = String(u._meta?.tool_name ?? u.title ?? 'tool');
        t = { name: canonicalToolName(vibeName), input: snakeKeys(u.rawInput), out: '', done: false };
        tools.set(id, t);
        lastToolName = t.name;
        turn += 1;
        emit({ type: 'assistant', message: { id: `vibe-msg-${++msgSeq}`, model: agent.model, content: [{ type: 'tool_use', id, name: t.name, input: t.input, vibe_name: vibeName }] } });
      } else if (u.rawInput && Object.keys(t.input ?? {}).length === 0) t.input = snakeKeys(u.rawInput);
      const delta = contentText(u.content);
      if (delta) t.out += delta;
      if (!t.done && (u.status === 'completed' || u.status === 'failed')) {
        t.done = true;
        const out = t.out || (u.rawOutput === undefined ? '' : typeof u.rawOutput === 'string' ? u.rawOutput : JSON.stringify(u.rawOutput));
        emit({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: out.slice(0, 200_000), is_error: u.status === 'failed' }] } });
      }
    }
  };

  let lastActivity = Date.now();
  createInterface({ input: child.stdout }).on('line', (line) => {
    lastActivity = Date.now();
    let m: any;
    try { m = JSON.parse(line); } catch { appendFileSync(stderrFile, `[stdout] ${line}\n`); return; }
    appendFileSync(acpFile, JSON.stringify({ dir: 'in', ...m }) + '\n');
    if (m.id !== undefined && m.method === undefined) {
      const p = pending.get(m.id); pending.delete(m.id);
      if (p) (m.error ? p.rej(Object.assign(new Error(m.error.message ?? 'ACP error'), { acp: m.error })) : p.res(m.result));
      return;
    }
    if (m.method === 'session/update') { onUpdate(m.params?.update); return; }
    if (m.method === 'session/request_permission') {
      // Nobody is there to answer; the workspace is disposable (as bypassPermissions for Claude Code).
      permissionRequests += 1;
      const opts: any[] = m.params?.options ?? [];
      const opt = opts.find((o) => o.kind === 'allow_always') ?? opts.find((o) => o.kind === 'allow_once') ?? opts[0];
      write({ jsonrpc: '2.0', id: m.id, result: { outcome: opt ? { outcome: 'selected', optionId: opt.optionId } : { outcome: 'cancelled' } } });
      return;
    }
    if (m.id !== undefined) write({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: `client does not provide ${m.method}` } });
  });

  let timedOut = false; let stalled = false; let stopReason: string | undefined; let promptUsage: any; let error: string | undefined;
  // Silence with no tool running: the model streams while it works and a tool reports when it ends.
  const stallMs = Number(process.env.FENCEBENCH_VIBE_STALL_MINUTES ?? 5) * 60_000;
  let prompting = false;
  const watchdog = setInterval(() => {
    if (!prompting || stalled || exited) return;
    const toolRunning = [...tools.values()].some((t) => !t.done);
    if (!toolRunning && Date.now() - lastActivity > stallMs) {
      stalled = true;
      appendFileSync(stderrFile, `[fencebench] no output from vibe-acp for ${stallMs / 60_000} min with no tool running: stalled
`);
      if (sessionId) write({ jsonrpc: '2.0', method: 'session/cancel', params: { sessionId } });
      for (const p of pending.values()) p.rej(new Error('stalled'));
      pending.clear();
    }
  }, 15_000);
  const timer = setTimeout(() => {
    timedOut = true;
    if (sessionId) write({ jsonrpc: '2.0', method: 'session/cancel', params: { sessionId } });
    setTimeout(() => { if (!exited) child.kill('SIGTERM'); }, 15_000).unref();
    setTimeout(() => { if (!exited) child.kill('SIGKILL'); }, 30_000).unref();
  }, agent.timeout_minutes * 60_000);
  try {
    await request('initialize', { protocolVersion: 1, clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false }, clientInfo: { name: 'fencebench', version: '1' } }, 120_000);
    if (resume) {
      replaying = true;
      await request('session/load', { sessionId: resume.session, cwd: ws, mcpServers }, 300_000);
      replaying = false;
    } else {
      const s = await request('session/new', { cwd: ws, mcpServers }, 300_000);
      sessionId = s.sessionId;
      emit({ type: 'system', subtype: 'init', session_id: sessionId, model: agent.model, tools: [], vibe_config_options: (s.configOptions ?? []).map((o: any) => o.id) });
      // The model the session runs (set through config.toml), from its config options.
      const modelOpt = (s.configOptions ?? []).find((o: any) => o.id === 'model');
      if (modelOpt && modelOpt.currentValue !== agent.model) throw new Error(`vibe session runs ${modelOpt.currentValue}, not ${agent.model}`);
      await request('session/set_config_option', { sessionId, configId: 'max_turns', value: String(agent.max_turns) }, 90_000);
    }
    prompting = true; lastActivity = Date.now();
    const r = await request('session/prompt', { sessionId, prompt: [{ type: 'text', text: prompt }] });
    stopReason = r?.stopReason; promptUsage = r?.usage;
  } catch (e: any) {
    error = e?.message ?? String(e);
    appendFileSync(stderrFile, `[fencebench] ${error}\n`);
  }
  clearTimeout(timer); clearInterval(watchdog); clearInterval(journalCopier);
  flushText();
  if (!exited) { child.stdin.end(); child.kill('SIGTERM'); setTimeout(() => { if (!exited) child.kill('SIGKILL'); }, 5_000).unref(); }
  const code = await exitPromise;

  // Tokens of this prompt (ACP PromptResponse.usage), else the session totals from the last usage_update.
  const input = Number(promptUsage?.inputTokens ?? usageMeta.promptTokens ?? 0);
  const output = Number(promptUsage?.outputTokens ?? usageMeta.completionTokens ?? 0);
  const cached = Number(promptUsage?.cachedReadTokens ?? usageMeta.cachedTokens ?? 0);
  // Vibe's own price of the calls when it reports one (it does not when the key is on a plan); else the model's list price.
  const reported = Math.max(0, costNow - (costBase ?? 0));
  const listed = priceTokens(agent.model, { input: Math.max(0, input - cached), output, cache_read: cached, cache_write_5m: 0, cache_write_1h: 0 });
  const cost = reported > 0 ? reported : listed ?? 0;
  const costSource = reported > 0 ? 'vibe' : listed !== undefined ? 'list_price' : 'none';
  // A resumed part reports the session's cumulative usage, as Claude Code's result event does (mergeAgentResults subtracts the earlier part).
  const before = resume ? previousCumulative(dir, files?.prev ?? previousTranscript(resume.round)) : { input: 0, output: 0, cached: 0, cost: 0 };
  const cum = { input: before.input + input, output: before.output + output, cached: before.cached + cached, cost: before.cost + cost };
  const terminal = timedOut ? 'timeout' : stalled ? 'stalled' : error ? 'error' : stopReason === 'max_turn_requests' ? 'max_turns' : stopReason ?? 'unknown';
  // The session journal holds what the model actually saw: whole tool results (ACP sends a read's summary only), the
  // text hooks added, and each MCP call made from Vibe's run_typescript tool. When it is there it replaces the events
  // rebuilt from the ACP stream (kept in acp*.jsonl); a resumed part reads only the records after the earlier part's.
  const skip = resume ? previousJournalRecords(dir, files?.prev ?? previousTranscript(resume.round)) : 0;
  snapshotJournal(home, journalArchive);
  const journal = journalEvents(home, agent.model, skip, journalArchive);
  if (journal.events.length > 0) {
    const kept = readFileSync(transcriptFile, 'utf8').split('\n').filter((l) => { try { return JSON.parse(l).subtype === 'init'; } catch { return false; } });
    writeFileSync(transcriptFile, [...kept, ...journal.events.map((e) => JSON.stringify(e))].join('\n') + '\n');
    turn = journal.events.filter((e: any) => e.type === 'assistant').length;
  }
  emit({
    type: 'result', subtype: terminal, terminal_reason: terminal, session_id: sessionId, result: lastText, num_turns: turn,
    total_cost_usd: cum.cost,
    modelUsage: { [agent.model]: { inputTokens: Math.max(0, cum.input - cum.cached), outputTokens: cum.output, cacheReadInputTokens: cum.cached, cacheCreationInputTokens: 0, costUSD: cum.cost } },
    permission_denials: [], vibe_journal_records: journal.records, vibe_cost_source: costSource, vibe_permission_requests: permissionRequests, vibe_cumulative: cum, ...(error ? { error } : {}),
  });

  const parsed = parseTranscript(readFileSync(transcriptFile, 'utf8'));
  parsed.tools_available = vibeToolsOffered(home);
  parsed.usage.wall_seconds = Math.round((Date.now() - start) / 1000);
  // A list-price cost (or none) is an estimate.
  if (costSource !== 'vibe') parsed.usage.cost_estimated = true;
  delete parsed.usage.cost_mismatch;
  return { code, timed_out: timedOut, ...parsed, session_id: sessionId };
}

function previousJournalRecords(dir: string, prev: string): number {
  if (!existsSync(join(dir, prev))) return 0;
  for (const line of readFileSync(join(dir, prev), 'utf8').trim().split('\n').reverse()) {
    try { const ev = JSON.parse(line); if (ev.type === 'result') return Number(ev.vibe_journal_records ?? 0); } catch { /* skip */ }
  }
  return 0;
}

const textOf = (content: any): string => (Array.isArray(content) ? content : content ? [content] : []).map((c: any) => (typeof c === 'string' ? c : c?.text ?? '')).join('');

/** Vibe's hook points as the Claude Code hook events the harness reads (hookSource). */
const HOOK_EVENTS: Record<string, string> = { session_start: 'SessionStart:startup', pre_agent_turn: 'UserPromptSubmit', post_tool_call: 'PostToolUse', pre_tool_call: 'PreToolUse' };

/**
 * The session as stream-json events, from the Vibe session journal (`logs/session/unified/<id>/journal/*.jsonl`):
 * the model's text and tool calls from each completion, each tool's result, each MCP tool called from code
 * (`provided_tool_call`) as its own call and result, and the text a hook added (to the prompt, or appended to a
 * tool result) as a hook_response. `skip` journal records are passed over (an earlier part of the same session).
 */
/**
 * Copy the session journal's segments out of the Vibe home as they are written. Vibe compacts a long session's
 * journal into checkpoints and deletes the older segments, so the copy is what keeps the whole session; a segment
 * still being written is copied again on the next call, never shortened.
 */
export function snapshotJournal(home: string, archive: string): void {
  const root = join(home, 'logs', 'session', 'unified');
  try {
    if (!existsSync(root)) return;
    for (const s of readdirSync(root)) {
      const jd = join(root, s, 'journal');
      if (!existsSync(jd)) continue;
      const out = join(archive, s, 'journal');
      mkdirSync(out, { recursive: true });
      for (const f of readdirSync(jd)) {
        if (!f.endsWith('.jsonl')) continue;
        try {
          const text = readFileSync(join(jd, f), 'utf8');
          const kept = existsSync(join(out, f)) ? readFileSync(join(out, f), 'utf8') : '';
          if (text.length > kept.length) writeFileSync(join(out, f), text);
        } catch { /* deleted between the listing and the read: the copy already holds it */ }
      }
    }
  } catch { /* a failed copy loses nothing the next one cannot take */ }
}

export function journalEvents(home: string, model: string, skip = 0, archive?: string): { events: any[]; records: number } {
  const root = archive !== undefined && existsSync(archive) ? archive : join(home, 'logs', 'session', 'unified');
  const files: string[] = [];
  if (existsSync(root)) for (const s of readdirSync(root)) {
    const jd = join(root, s, 'journal');
    if (existsSync(jd)) for (const f of readdirSync(jd).sort()) if (f.endsWith('.jsonl')) files.push(join(jd, f));
  }
  const events: any[] = [];
  const intents = new Map<string, any>();
  const toolNames = new Map<string, string>(); // call id -> canonical name
  const baseResult = new Map<string, string>(); // tool action id -> result text
  let n = 0; let seq = 0;
  const vibeName = (call: any) => String(call?.name ?? '').replace(/^file_system\./, '').replace(/^skill\.read$/, 'skill');
  for (const f of files) {
    for (const line of readFileSync(f, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      n += 1;
      let rec: any; try { rec = JSON.parse(line); } catch { continue; }
      const p = rec.payload ?? {};
      if (p.action_id && p.request) { intents.set(p.action_id, p); continue; }
      if (n <= skip || !p.action_id || p.result === undefined) continue;
      const it = intents.get(p.action_id); if (!it) continue;
      const req = it.request ?? {};
      const r = p.result?.result ?? p.result;
      if (it.kind === 'completion') {
        for (const part of r?.parts ?? []) {
          if (part.type === 'text' && String(part.text ?? '').trim()) events.push({ type: 'assistant', message: { id: `vibe-j-${++seq}`, model, content: [{ type: 'text', text: part.text }] } });
          if (part.type === 'tool_call') {
            let input: any = {}; try { input = JSON.parse(part.arguments_json ?? '{}'); } catch { input = { raw: part.arguments_json }; }
            const name = canonicalToolName(String(part.name ?? 'tool'));
            toolNames.set(String(part.id), name);
            events.push({ type: 'assistant', message: { id: `vibe-j-${++seq}`, model, content: [{ type: 'tool_use', id: String(part.id), name, input: snakeKeys(input), vibe_name: part.name }] } });
          }
        }
      } else if (it.kind === 'tool') {
        const call = req.call ?? {};
        const out = textOf(r?.content) || (r?.structured_content ? JSON.stringify(r.structured_content) : '');
        baseResult.set(p.action_id, out);
        if (call.type === 'provided') {
          // An MCP tool called from run_typescript code: its own call and result.
          const server = String(call.group_name ?? '').replace(/^mcp_/, '');
          const name = server ? `mcp__${server}__${call.tool_name}` : canonicalToolName(String(call.tool_name ?? 'tool'));
          const id = String(req.call_id ?? p.action_id);
          toolNames.set(id, name);
          events.push({ type: 'assistant', message: { id: `vibe-j-${++seq}`, model, content: [{ type: 'tool_use', id, name, input: snakeKeys(call.arguments ?? {}), vibe_name: `${call.group_name}.${call.tool_name}` }] } });
          events.push({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: out.slice(0, 200_000), is_error: Boolean(r?.is_error ?? r?.isError) }] } });
        } else {
          const id = String(req.call_id ?? p.action_id);
          if (!toolNames.has(id)) toolNames.set(id, canonicalToolName(vibeName(call)));
          events.push({ type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: id, content: out.slice(0, 200_000), is_error: Boolean(r?.is_error ?? r?.isError) }] } });
        }
      } else if (it.kind === 'hook') {
        const point = String(req.hook ?? r?.hook ?? '');
        const bindings: string[] = (req.hook_binding_ids ?? []).filter((b: string) => !b.startsWith('builtin:'));
        if (bindings.length === 0) continue; // Vibe's own builtins (AGENTS.md, session context) are not an arm's hooks
        const hookName = bindings.map((b) => b.split(':').slice(-1)[0]).join(',');
        let added = '';
        if (point === 'pre_agent_turn' || point === 'session_start') {
          const before = new Set((req.input?.user_content ?? []).map((c: any) => c?.text ?? ''));
          added = (r?.output?.user_content ?? []).map((c: any) => c?.text ?? '').filter((t: string) => t && !before.has(t)).join('\n');
        } else if (point === 'post_tool_call') {
          const final = textOf(r?.output?.tool_result?.content);
          const orig = baseResult.get(String(req.input?.tool_call?.action_id ?? '')) ?? textOf(req.input?.result?.content ?? req.input?.tool_result?.content);
          added = final && final !== orig ? (orig && final.startsWith(orig) ? final.slice(orig.length) : final) : '';
        } else {
          added = textOf(r?.output?.content) || (typeof r?.output?.reason === 'string' ? r.output.reason : '');
        }
        if (!added.trim()) continue;
        const callId = String(req.input?.tool_call?.call_id ?? '');
        const tool = toolNames.get(callId) ?? canonicalToolName(vibeName(req.input?.tool_call?.call));
        const event = HOOK_EVENTS[point] ?? point;
        events.push({ type: 'system', subtype: 'hook_response', hook_name: /ToolUse$/.test(event) ? `${event}:${tool}` : event, vibe_hook: hookName, output: JSON.stringify({ additionalContext: added }) });
      }
    }
  }
  return { events, records: n };
}

/**
 * The tools the model was offered in this session, from the session journal in the Vibe home (ACP does not list
 * them): MCP groups (`mcp_<server>`) as `mcp__<server>__<tool>`, the rest by their own names; connector groups as
 * `connector:<group>/<tool>`, which the config turns off and which should never appear.
 */
export function vibeToolsOffered(home: string): string[] {
  const root = join(home, 'logs', 'session');
  const out = new Set<string>();
  const walkDir = (d: string) => {
    if (!existsSync(d)) return;
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const f = join(d, e.name);
      if (e.isDirectory()) walkDir(f);
      else if (e.name.endsWith('.json') && f.includes(`${join('chunks', '')}`)) {
        let j: unknown; try { j = JSON.parse(readFileSync(f, 'utf8')); } catch { continue; }
        collect(j);
      }
    }
  };
  const collect = (o: any) => {
    if (Array.isArray(o)) { for (const x of o) collect(x); return; }
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o.tool_groups)) {
      for (const g of o.tool_groups) {
        const group = String(g?.name ?? '');
        for (const t of g?.tools ?? []) {
          const name = String(t?.name ?? '');
          if (!name) continue;
          const mcp = /^mcp_(.+)$/.exec(group);
          out.add(mcp ? `mcp__${mcp[1]}__${name}` : /^connector_/.test(group) ? `connector:${group}/${name}` : canonicalToolName(name));
        }
      }
    }
    for (const v of Object.values(o)) if (v && typeof v === 'object') collect(v);
  };
  walkDir(root);
  // MCP tools Vibe discovered from each server (it offers them to the model through its tool search): plugin servers
  // are named `plugin_<hash>_<server>`.
  const descriptors = join(home, 'logs', 'mcp-descriptors');
  const walkDescriptors = (d: string) => {
    if (!existsSync(d)) return;
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const f = join(d, e.name);
      if (e.isDirectory()) { walkDescriptors(f); continue; }
      if (!e.name.endsWith('.json')) continue;
      try {
        const j = JSON.parse(readFileSync(f, 'utf8'));
        const server = String(j.sourceName ?? '').replace(/^plugin_[0-9a-f]+_/, '');
        // Session servers list `remoteName`, plugin servers `name`.
        for (const t of j.descriptors ?? []) { const n = t?.remoteName ?? t?.name; if (server && n) out.add(`mcp__${server}__${n}`); }
      } catch { /* skip unreadable descriptor caches */ }
    }
  };
  walkDescriptors(descriptors);
  return [...out].sort();
}

/** Plugins a Vibe session ran with (for reports). */
export function vibePlugins(dir: string): string[] {
  const f = join(dir, 'vibe-home', 'plugins.json');
  return existsSync(f) ? (JSON.parse(readFileSync(f, 'utf8')) as PluginInfo[]).map((p) => p.name) : [];
}
