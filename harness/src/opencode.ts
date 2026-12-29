/**
 * OpenCode as the agent under test, driven over the Agent Client Protocol (ACP, JSON-RPC over stdio) through
 * `opencode acp`. Each session gets its own isolated HOME and XDG directories holding only the selected provider
 * config (e.g. `km-ai-192` / `ai-node-litellm` with the `coder` model) and the arm's MCP servers and OpenCode plugin,
 * so no user config, plugin, skill, MCP server, CLAUDE.md or AGENTS.md of the operator leaks into the agent.
 *
 * The session is written to `transcript*.jsonl` in the stream-json shape the rest of the harness reads (tool names
 * mapped to their canonical names: bash -> Bash, read -> Read, ...; Code Mode `execute` calls to MCP servers mapped
 * to `mcp__<server>__<tool>`), so grading, the judge and the surfacing measure treat all hosts alike. The raw ACP
 * traffic is kept beside it as `acp*.jsonl`.
 */
import { NATIVE_PLUGIN_TOOL, OPENCODE_MCP_PREFIX } from './store-tools.ts';
import { spawn, type ChildProcess } from 'node:child_process';
import { request as httpRequest } from 'node:http';
import { createServer } from 'node:net';
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { hostPathPrepend, parseTranscript, type AgentResult } from './agent.ts';
import { priceTokens } from './pricing.ts';
import { detectUnparsedToolCall } from './unparsed-call.ts';
import { agentIdleMs, sh } from './shell.ts';
import type { AgentConfig, ArmHost } from './types.ts';
import { expandHostValue } from './workspace.ts';

const HOST_ONLY_ENV = /^(CLAUDECODE|CLAUDE_CODE_\w+|CLAUDE_CONFIG_DIR|CLAUDE_COWORK_\w+|CLAUDE_MEMORY_STORES|CLAUDE_ADDITIONAL_DIRECTORIES|CCR_\w+|VIBE_\w+|MISTRAL_API_KEY|OPENCODE_\w+|XDG_(CONFIG|DATA|STATE|CACHE)_HOME)$/;

const TOOL_NAMES: Record<string, string> = {
  bash: 'Bash', shell: 'Bash', read: 'Read', read_file: 'Read', grep: 'Grep', glob: 'Glob', find: 'Glob',
  edit: 'Edit', patch: 'Edit', apply_patch: 'Edit', multiedit: 'Edit',
  write: 'Write', write_file: 'Write', skill: 'Skill', todo: 'TodoWrite', task: 'Task',
  webfetch: 'WebFetch', web_fetch: 'WebFetch', websearch: 'WebSearch', web_search: 'WebSearch',
};

/** Normalize OpenCode tool input keys so the harness reads Claude Code's `file_path`, `command`, `pattern`, etc. */
export function normalizeOpencodeInput(toolName: string, input: unknown): Record<string, any> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    const snake = k.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase());
    out[snake] = v;
  }
  if (out.path && !out.file_path && /^(Read|Edit|Write)$/.test(toolName)) {
    out.file_path = out.path;
  }
  return out;
}

/**
 * Map an OpenCode tool name (and Code Mode `execute` input) to the canonical name the harness reads.
 * When OpenCode invokes an MCP tool via Code Mode (`execute` with `tools.<server>.<tool>(...)`), map
 * decision-store MCP servers to `mcp__<server>__<tool>` so `isDecisionLookup`, `surfacePoint` and
 * `evidence` see every MCP call.
 */
export function canonicalOpencodeToolName(opencodeName: string, input?: Record<string, any>): string {
  const raw = opencodeName.replace(/^file_system\./, '');
  if (raw === 'execute' && typeof input?.code === 'string') {
    // `tools.<server>.<tool>(`, with either part also written as `["<name>"]`.
    const m = /\btools(?:\.([a-zA-Z0-9_-]+)|\[['"]([a-zA-Z0-9_-]+)['"]\])(?:\.([a-zA-Z0-9_]+)|\[['"]([a-zA-Z0-9_]+)['"]\])\s*\(/.exec(input.code);
    const server = m?.[1] ?? m?.[2];
    const tool = m?.[3] ?? m?.[4];
    if (server && tool && server !== 'opencode' && server !== 'automation') {
      return `mcp__${server}__${tool}`;
    }
  }
  if (TOOL_NAMES[raw]) return TOOL_NAMES[raw];
  const m = /^([^._]+)[._](.+)$/.exec(raw);
  // A plugin's native tool (hindsight's opencode plugin adds `hindsight_search_pages`) is not an MCP tool: keep its name.
  if (m && OPENCODE_MCP_PREFIX.test(m[1]) && !(NATIVE_PLUGIN_TOOL.test(raw) && !NATIVE_PLUGIN_TOOL.test(m[2]))) {
    return `mcp__${m[1]}__${m[2]}`;
  }
  return raw;
}

/** Convert FenceBench's `{ mcpServers: { ... } }` config file into OpenCode's `opencode.json` `mcp` map. */
export function opencodeMcpConfig(file: string | undefined, remotes: Record<string, string> = {}): Record<string, any> {
  if (!file || !existsSync(file)) return {};
  const cfg = JSON.parse(readFileSync(file, 'utf8'));
  const out: Record<string, any> = {};
  for (const [name, s] of Object.entries<any>(cfg.mcpServers ?? {})) {
    if (s.type === 'http' || s.type === 'streamable-http' || (s.url && !s.command)) {
      out[name] = { type: 'remote', url: s.url, ...(s.headers ? { headers: s.headers } : {}), enabled: true };
    } else if (remotes[name]) {
      // A server with `opencode_http` that was pre-started over streamable HTTP: OpenCode connects to it as a remote server.
      out[name] = { type: 'remote', url: remotes[name], ...(s.opencode_protocol ? { protocol: s.opencode_protocol } : {}), enabled: true };
    } else {
      out[name] = {
        type: 'local',
        // A server can pin OpenCode's MCP protocol (`opencode_protocol` in the arm's mcp.json). basic-memory 4.1.3 serves only
        // 2026-07-28, and OpenCode 2.4.5 otherwise sometimes starts a legacy initialize on a connection already serving it.
        ...(s.opencode_protocol ? { protocol: s.opencode_protocol } : {}),
        command: [s.command, ...(s.args ?? [])],
        ...(s.env && Object.keys(s.env).length > 0 ? { environment: s.env } : {}),
        enabled: true,
      };
    }
  }
  return out;
}

type HttpSpec = { name: string; command: string; args: string[]; env: Record<string, string>; httpArgs: string[]; path: string; readySeconds: number };

/** The servers of the arm's mcp.json that ask to be pre-started over streamable HTTP (`opencode_http`). */
export function opencodeHttpServers(file: string | undefined): HttpSpec[] {
  if (!file || !existsSync(file)) return [];
  const cfg = JSON.parse(readFileSync(file, 'utf8'));
  const out: HttpSpec[] = [];
  for (const [name, s] of Object.entries<any>(cfg.mcpServers ?? {})) {
    if (!s.opencode_http || !s.command) continue;
    const h = s.opencode_http;
    out.push({
      name, command: s.command, args: s.args ?? [], env: s.env ?? {},
      httpArgs: Array.isArray(h.args) ? h.args.map(String) : [],
      path: typeof h.path === 'string' ? (h.path.startsWith('/') ? h.path : `/${h.path}`) : '/mcp',
      readySeconds: Number(h.ready_seconds ?? 90),
    });
  }
  return out;
}

async function freePort(): Promise<number> {
  return new Promise((res, rej) => {
    const srv = createServer();
    srv.on('error', rej);
    srv.listen(0, '127.0.0.1', () => {
      const port = (srv.address() as { port: number }).port;
      srv.close(() => res(port));
    });
  });
}

/** True once any HTTP response (any status) comes back from the URL. */
function answersHttp(url: string): Promise<boolean> {
  return new Promise((res) => {
    const req = httpRequest(url, { method: 'GET', timeout: 2000 }, (r) => { r.resume(); res(true); });
    req.on('timeout', () => req.destroy());
    req.on('error', () => res(false));
    req.end();
  });
}

async function stopServer(child: ChildProcess, done: Promise<unknown>): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  child.kill('SIGTERM');
  const t = setTimeout(() => child.kill('SIGKILL'), 5_000);
  await done;
  clearTimeout(t);
}

/**
 * Pre-starts each `opencode_http` server of the arm over streamable HTTP on a free localhost port and waits until it
 * answers. OpenCode then gets a remote entry for it instead of spawning a stdio copy (whose discovery probe races the
 * server's slow start). A server that is not up within its `ready_seconds` is killed, noted, and left to the local entry.
 */
async function startHttpServers(specs: HttpSpec[], env: NodeJS.ProcessEnv, ws: string, dir: string, sfx: string): Promise<{ urls: Record<string, string>; notes: string[]; seconds: number; stop: () => Promise<void> }> {
  const urls: Record<string, string> = {}; const notes: string[] = []; const running: Array<{ child: ChildProcess; done: Promise<unknown> }> = [];
  const t0 = Date.now();
  await Promise.all(specs.map(async (s) => {
    const port = await freePort();
    const url = `http://127.0.0.1:${port}${s.path}`;
    const log = join(dir, `mcp-${s.name}-http${sfx}.log`);
    writeFileSync(log, '');
    const child = spawn(s.command, [...s.args, ...s.httpArgs.map((a) => a.replaceAll('{port}', String(port)))], { cwd: ws, env: { ...env, ...s.env }, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout!.on('data', (d) => appendFileSync(log, d));
    child.stderr!.on('data', (d) => appendFileSync(log, d));
    let spawnError: string | undefined;
    child.on('error', (e) => { spawnError = e.message; });
    const done = new Promise<unknown>((r) => child.on('close', r));
    running.push({ child, done });
    const deadline = Date.now() + s.readySeconds * 1000;
    let up = false;
    for (;;) {
      if (await answersHttp(url)) { up = true; break; }
      if (spawnError || child.exitCode !== null || child.signalCode !== null || Date.now() >= deadline) break;
      await new Promise((r) => setTimeout(r, 500));
    }
    if (up) { urls[s.name] = url; return; }
    notes.push(`[fencebench] MCP server ${s.name} not up over HTTP at ${url} within ${s.readySeconds}s${spawnError ? ` (${spawnError})` : ''}: killed, using the local entry`);
    await stopServer(child, done);
  }));
  return { urls, notes, seconds: (Date.now() - t0) / 1000, stop: async () => { await Promise.all(running.map((r) => stopServer(r.child, r.done))); } };
}

/** Rewrites the entries of the `opencode_http` servers in an existing opencode.json: remote at the new URL, or back to local. */
function rewriteHttpEntries(configPath: string, mcpFile: string, specs: HttpSpec[], urls: Record<string, string>): void {
  const cfg = JSON.parse(readFileSync(configPath, 'utf8'));
  const entries = opencodeMcpConfig(mcpFile, urls);
  cfg.mcp = cfg.mcp ?? {};
  for (const s of specs) cfg.mcp[s.name] = entries[s.name];
  writeFileSync(configPath, JSON.stringify(cfg, null, 2) + '\n');
}

/** The OpenAI-compatible endpoint and model alias of an agent; none for a built-in OpenCode provider. */
export function opencodeEndpoint(agent: AgentConfig): { provider: string; alias: string; baseURL: string; apiKeyEnv: string } | undefined {
  const [provider = 'km-ai-192', ...rest] = (agent.model || 'km-ai-192/coder').split('/');
  const alias = rest.join('/') || 'coder';
  const customBaseURL = process.env.FENCEBENCH_OPENCODE_BASE_URL;
  // Built-in OpenCode providers (anthropic, openai, xai, google, etc.) work natively unless overridden.
  if (provider !== 'km-ai-192' && !customBaseURL) return undefined;
  return { provider, alias, baseURL: customBaseURL ?? 'http://10.66.66.1/v1', apiKeyEnv: process.env.FENCEBENCH_OPENCODE_API_KEY_ENV ?? 'AINODE_API_KEY' };
}

function buildProviderConfig(agent: AgentConfig): Record<string, any> | undefined {
  const endpoint = opencodeEndpoint(agent);
  if (!endpoint) return undefined;
  const { provider, alias: modelId, baseURL, apiKeyEnv } = endpoint;
  const effort = agent.effort === 'high' ? 'xhigh' : (agent.effort || 'low');
  return {
    [provider]: {
      name: provider === 'km-ai-192' ? 'ai-node-litellm' : provider,
      package: 'aisdk:@ai-sdk/openai-compatible',
      env: [apiKeyEnv],
      settings: {
        baseURL,
        apiKey: `{env:${apiKeyEnv}}`,
      },
      models: {
        [modelId]: {
          name: modelId,
          capabilities: {
            tools: true,
            input: ['text', 'image'],
            output: ['text'],
            reasoning: { supported: true },
          },
          compatibility: {
            reasoningField: 'reasoning_content',
          },
          limit: {
            context: 262144,
            output: 131072,
          },
          settings: {
            reasoningEffort: effort,
          },
          body: {
            temperature: 1,
            top_p: 0.95,
          },
          variants: [
            { id: 'low', settings: { reasoningEffort: 'low' } },
            { id: 'medium', settings: { reasoningEffort: 'medium' } },
            { id: 'xhigh', settings: { reasoningEffort: 'xhigh' } },
          ],
        },
      },
    },
  };
}

/** OpenCode's tools that reach the web; denied for every arm, so no arm's agent can look anything up outside its workspace and store. */
export const OPENCODE_WEB_TOOLS = ['webfetch', 'websearch', 'codesearch'];

/**
 * Prepare a fresh, isolated OpenCode home for one session:
 * - Isolated HOME + XDG_* dirs so operator's ~/.claude/CLAUDE.md, ~/.agents/skills, ~/.config/opencode never leak.
 * - Minimal opencode.json with only the benchmark model provider, `permission: "allow"`, and the arm's MCP servers.
 * - If the arm provides `opencode_plugin_entry`, wire `<workspace>/.opencode/plugins/kibi.js` and git-exclude `/.opencode/`.
 */
export function prepareOpencodeHome(home: string, ws: string, arm: string, host: ArmHost, hostDir: string, agent: AgentConfig): { configPath: string; mcpNames: string[]; pluginEntry?: string } {
  const cfgDir = join(home, '.config', 'opencode');
  mkdirSync(cfgDir, { recursive: true });
  const mcpFile = host.opencode_mcp_config ?? host.mcp_config;
  const mcp = opencodeMcpConfig(mcpFile ? expandHostValue(mcpFile, hostDir, arm) : undefined);

  let pluginEntry: string | undefined;
  if (host.opencode_plugin_entry) {
    pluginEntry = expandHostValue(host.opencode_plugin_entry, hostDir, arm);
    if (!existsSync(pluginEntry)) throw new Error(`opencode plugin entry not found: ${pluginEntry}`);
    const plugDir = join(ws, '.opencode', 'plugins');
    mkdirSync(plugDir, { recursive: true });
    writeFileSync(join(plugDir, 'kibi.js'), `export { default } from ${JSON.stringify(pluginEntry)};\n`);
    const exclude = join(ws, '.git', 'info', 'exclude');
    const cur = existsSync(exclude) ? readFileSync(exclude, 'utf8') : '';
    if (!/^\/\.opencode\/$/m.test(cur)) {
      mkdirSync(dirname(exclude), { recursive: true });
      writeFileSync(exclude, cur + (cur.endsWith('\n') || !cur ? '' : '\n') + '/.opencode/\n');
    }
  }

  // The tool's own OpenCode install (plugins, skills, config entries), made by the arm's setup into an overlay home.
  const overlayExtra: Record<string, any> = {};
  if (host.opencode_home_overlay) {
    const overlay = expandHostValue(host.opencode_home_overlay, hostDir, arm);
    if (!existsSync(overlay)) throw new Error(`opencode home overlay not found: ${overlay}`);
    cpSync(overlay, home, { recursive: true });
    const own = ['opencode.json', 'opencode.jsonc'].map((f) => join(overlay, '.config', 'opencode', f)).find((f) => existsSync(f));
    if (own) {
      const cfg = JSON.parse(readFileSync(own, 'utf8').replace(/^\s*\/\/.*$/gm, ''));
      if (Array.isArray(cfg.plugin) && cfg.plugin.length) overlayExtra.plugin = cfg.plugin;
      // OpenCode 2 installers write `mcp.servers`; the harness's config uses the map form both versions read.
      if (cfg.mcp && typeof cfg.mcp === 'object') Object.assign(mcp, cfg.mcp.servers && typeof cfg.mcp.servers === 'object' ? cfg.mcp.servers : cfg.mcp);
      if (cfg.instructions) overlayExtra.instructions = cfg.instructions;
    }
  }

  const providers = buildProviderConfig(agent);
  const configPath = join(cfgDir, 'opencode.json');
  const config: Record<string, any> = {
    $schema: 'https://opencode.ai/config.json',
    model: agent.model,
    // Headless over ACP, OpenCode's `question` tool fails ("interactive prompt couldn't be shown") and the agent
    // guesses and proceeds instead of ending its turn with a question for the scripted user — the same reason
    // Claude Code passes `--disallowedTools AskUserQuestion`.
    permission: {
      '*': 'allow',
      question: 'deny',
      // The agent works offline from the web in every arm (the store tools and MCP servers may still use the network).
      ...Object.fromEntries(OPENCODE_WEB_TOOLS.map((t) => [t, 'deny'])),
    },
    // The same tools switched off in the older `tools` form, which OpenCode 1 reads and 2 ignores.
    tools: Object.fromEntries(OPENCODE_WEB_TOOLS.map((t) => [t, false])),
    mcp,
    ...overlayExtra,
    ...(providers ? { providers } : {}),
    agent: {
      explore: { disable: true },
      general: { disable: true },
    },
  };
  writeFileSync(configPath, JSON.stringify(config, null, 2) + '\n');
  return { configPath, mcpNames: Object.keys(mcp), pluginEntry };
}

function opencodeEnv(home: string, configPath: string, arm: string, host: ArmHost, hostDir: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [k, v] of Object.entries(process.env)) if (!HOST_ONLY_ENV.test(k)) env[k] = v;
  env.HOME = home;
  env.XDG_CONFIG_HOME = join(home, '.config');
  env.XDG_DATA_HOME = join(home, '.local', 'share');
  env.XDG_STATE_HOME = join(home, '.local', 'state');
  env.XDG_CACHE_HOME = join(home, '.cache');
  env.OPENCODE_CONFIG = configPath;
  const prepend = hostPathPrepend(host, hostDir);
  // Ensure the opencode binary's directory stays on PATH even if env.sh switched Node versions.
  const opencodeBin = process.env.FENCEBENCH_OPENCODE_BIN ? dirname(process.env.FENCEBENCH_OPENCODE_BIN) : '/home/looted/.nvm/versions/node/v24.21.0/bin';
  const extraPath = existsSync(opencodeBin) ? [opencodeBin] : [];
  env.PATH = [...prepend, env.PATH ?? '', ...extraPath].filter(Boolean).join(':');
  for (const [k, v] of Object.entries(host.env ?? {})) env[k] = expandHostValue(v, hostDir, arm);
  return env;
}

function contentText(content: any): string {
  if (!content) return '';
  const items = Array.isArray(content) ? content : [content];
  return items.map((c: any) => c?.content?.text ?? c?.text ?? (c?.type === 'diff' ? `diff ${c.path ?? ''}` : '')).filter(Boolean).join('');
}

const previousTranscript = (round: number) => (round <= 1 ? 'transcript.jsonl' : `transcript-reply${round - 1}.jsonl`);

function previousCumulative(dir: string, prev: string): { input: number; output: number; cached: number; thought: number; cost: number } {
  const zero = { input: 0, output: 0, cached: 0, thought: 0, cost: 0 };
  if (!existsSync(join(dir, prev))) return zero;
  for (const line of readFileSync(join(dir, prev), 'utf8').trim().split('\n').reverse()) {
    try { const ev = JSON.parse(line); if (ev.type === 'result' && ev.opencode_cumulative) return ev.opencode_cumulative; } catch { /* skip */ }
  }
  return zero;
}

export async function runOpencodeAgent(dir: string, arm: string, agent: AgentConfig, prompt: string, host: ArmHost, ws: string, hostDir: string, resume?: { session: string; round: number }): Promise<AgentResult> {
  const first = await runOpencodeAttempt(dir, arm, agent, prompt, host, ws, hostDir, resume);
  if (first.terminal_reason === 'stalled' && first.tool_calls.length > 0 && first.session_id) {
    return resumeStalled(dir, arm, agent, host, ws, hostDir, resume, first);
  }
  if (!['stalled', 'error'].includes(first.terminal_reason ?? '') || first.tool_calls.length > 0) return first;
  const sfx = resume ? `-reply${resume.round}` : '';
  for (const f of [`transcript${sfx}.jsonl`, `acp${sfx}.jsonl`, `agent-stderr${sfx}.log`]) {
    if (existsSync(join(dir, f))) renameSync(join(dir, f), join(dir, f + '.stalled'));
  }
  if (!resume) {
    const home = join(dir, 'opencode-home');
    sh(`rm -rf ${JSON.stringify(home)}`, { quiet: true });
  }
  const second = await runOpencodeAttempt(dir, arm, agent, prompt, host, ws, hostDir, resume);
  second.usage.wall_seconds += first.usage.wall_seconds;
  const httpStart = ((first as any).opencode_mcp_http_start_seconds ?? 0) + ((second as any).opencode_mcp_http_start_seconds ?? 0);
  return { ...second, ...(httpStart > 0 ? { opencode_mcp_http_start_seconds: Math.round(httpStart * 10) / 10 } : {}), opencode_stall_retries: 1 } as AgentResult;
}

async function resumeStalled(dir: string, arm: string, agent: AgentConfig, host: ArmHost, ws: string, hostDir: string, resume: { session: string; round: number } | undefined, first: AgentResult): Promise<AgentResult> {
  const sfx = resume ? `-reply${resume.round}` : '';
  const main = `transcript${sfx}.jsonl`;
  const more = await runOpencodeAttempt(dir, arm, agent, 'Continue.', host, ws, hostDir, { session: first.session_id!, round: 0 }, { sfx: `${sfx}-stall`, prev: main });
  const lines = (f: string) => readFileSync(join(dir, f), 'utf8').split('\n').filter((l) => l.trim());
  const type = (l: string) => { try { const e = JSON.parse(l); return e.type === 'result' ? 'result' : e.subtype === 'init' ? 'init' : 'event'; } catch { return 'bad'; } };
  const combined = [...lines(main).filter((l) => type(l) !== 'result'), ...lines(`transcript${sfx}-stall.jsonl`).filter((l) => type(l) !== 'init')];
  writeFileSync(join(dir, main), combined.join('\n') + '\n');
  const parsed = parseTranscript(readFileSync(join(dir, main), 'utf8'));
  parsed.usage.wall_seconds = first.usage.wall_seconds + more.usage.wall_seconds;
  if (more.usage.cost_estimated || first.usage.cost_estimated) parsed.usage.cost_estimated = true;
  delete parsed.usage.cost_mismatch;
  // The last result event counts its own run's turns only; tokens and cost in it are cumulative.
  parsed.usage.turns = first.usage.turns + more.usage.turns;
  // OpenCode's transcript has no tool list: each run builds its own from its log, so the parse of both has none.
  // A server that either run went without leaves the step as a session without it would be: none of its tools, so invalid for its arm.
  const lost = [sfx, `${sfx}-stall`].flatMap((s) => {
    const names: string[] = JSON.parse(readFileSync(join(dir, `agent-command${s}.json`), 'utf8')).mcp_servers;
    const log = readFileSync(join(dir, `agent-stderr${s}.log`), 'utf8');
    return names.filter((name) => mcpConnectState(log, name) !== 'ok');
  });
  parsed.tools_available = [...new Set([...first.tools_available, ...more.tools_available, ...parsed.tools_available])]
    .filter((t) => !lost.some((name) => t.startsWith(`mcp__${name}__`) || (name === 'kibi' && /kb_/.test(t))));
  const httpStart = ((first as any).opencode_mcp_http_start_seconds ?? 0) + ((more as any).opencode_mcp_http_start_seconds ?? 0);
  const retries = ((first as any).opencode_mcp_connect_retries ?? 0) + ((more as any).opencode_mcp_connect_retries ?? 0);
  const failed = [...new Set<string>([...((first as any).opencode_mcp_connect_failed ?? []), ...((more as any).opencode_mcp_connect_failed ?? [])])];
  return { ...more, ...parsed, ...(httpStart > 0 ? { opencode_mcp_http_start_seconds: Math.round(httpStart * 10) / 10 } : {}), ...(retries > 0 ? { opencode_mcp_connect_retries: retries } : {}), ...(failed.length > 0 ? { opencode_mcp_connect_failed: failed } : {}), session_id: first.session_id, timed_out: more.timed_out, opencode_stall_resumed: 1 } as AgentResult;
}

const MCP_CONNECT_RETRIES = 3;

/**
 * One OpenCode session, with the MCP connect check: OpenCode sometimes fails to connect an MCP server (a race between
 * its discovery probe and the initialize request), and then the agent runs without that tool. Nothing has happened
 * before the prompt, so a failed connect is retried from scratch (a fresh session wipes the home; a resume keeps it,
 * since the session store lives there). After MCP_CONNECT_RETRIES retries the prompt is sent anyway and the failure
 * is recorded on the result.
 */
async function runOpencodeAttempt(dir: string, arm: string, agent: AgentConfig, prompt: string, host: ArmHost, ws: string, hostDir: string, resume?: { session: string; round: number }, files?: { sfx: string; prev: string }): Promise<AgentResult> {
  const sfx = files?.sfx ?? (resume ? `-reply${resume.round}` : '');
  let failedWall = 0; let httpStart = 0;
  for (let n = 0; ; n++) {
    const abortOnMcpFail = n < MCP_CONNECT_RETRIES;
    const { result, mcpFailed, aborted } = await runOpencodeOnce(dir, arm, agent, prompt, host, ws, hostDir, resume, files, abortOnMcpFail);
    result.usage.wall_seconds += failedWall;
    httpStart += (result as any).opencode_mcp_http_start_seconds ?? 0;
    if (aborted) {
      failedWall = result.usage.wall_seconds;
      for (const f of [`transcript${sfx}.jsonl`, `acp${sfx}.jsonl`, `agent-stderr${sfx}.log`]) {
        if (existsSync(join(dir, f))) renameSync(join(dir, f), join(dir, `${f}.mcpfail${n + 1}`));
      }
      if (!resume) sh(`rm -rf ${JSON.stringify(join(dir, 'opencode-home'))}`, { quiet: true });
      continue;
    }
    return { ...result, ...(httpStart > 0 ? { opencode_mcp_http_start_seconds: Math.round(httpStart * 10) / 10 } : {}), ...(n > 0 ? { opencode_mcp_connect_retries: n } : {}), ...(mcpFailed.length > 0 ? { opencode_mcp_connect_failed: mcpFailed } : {}) } as AgentResult;
  }
}

/** How each expected MCP server's connect ended in OpenCode's log: `failed` (a "mcp connect failed" line and no connect with tools), or `ok`. */
function mcpConnectState(stderrText: string, name: string): 'ok' | 'failed' | undefined {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const ok = new RegExp(`message="mcp connected"[^\\n]*\\bserver=${esc}(?=\\s|$)[^\\n]*\\btools=(\\d+)`, 'g');
  let connected = false; let empty = false;
  for (const m of stderrText.matchAll(ok)) { if (Number(m[1]) > 0) connected = true; else empty = true; }
  if (connected) return 'ok';
  if (empty || new RegExp(`message="mcp connect failed"[^\\n]*\\bserver=${esc}(?=\\s|$)`).test(stderrText)) return 'failed';
  return undefined;
}

/** Polls the stderr file until every server has logged a connect result; returns the failed ones. A timeout leaves a note and counts as no failure. */
async function waitForMcp(names: string[], stderrFile: string, gone: () => boolean): Promise<string[]> {
  if (names.length === 0) return [];
  const limitMs = Number(process.env.FENCEBENCH_OPENCODE_MCP_WAIT_SECONDS ?? 90) * 1000;
  const deadline = Date.now() + limitMs;
  for (;;) {
    const text = existsSync(stderrFile) ? readFileSync(stderrFile, 'utf8') : '';
    const states = names.map((n) => [n, mcpConnectState(text, n)] as const);
    if (states.every(([, st]) => st)) return states.filter(([, st]) => st === 'failed').map(([n]) => n);
    if (gone()) return [];
    if (Date.now() >= deadline) {
      const waiting = states.filter(([, st]) => !st).map(([n]) => n);
      appendFileSync(stderrFile, `[fencebench] no MCP connect result for ${waiting.join(', ')} after ${limitMs / 1000}s: continuing\n`);
      return states.filter(([, st]) => st === 'failed').map(([n]) => n);
    }
    await new Promise((r) => setTimeout(r, 500));
  }
}

async function runOpencodeOnce(dir: string, arm: string, agent: AgentConfig, prompt: string, host: ArmHost, ws: string, hostDir: string, resume: { session: string; round: number } | undefined, files: { sfx: string; prev: string } | undefined, abortOnMcpFail: boolean): Promise<{ result: AgentResult; mcpFailed: string[]; aborted: boolean }> {
  const sfx = files?.sfx ?? (resume ? `-reply${resume.round}` : '');
  const home = join(dir, 'opencode-home');
  const configPath = join(home, '.config', 'opencode', 'opencode.json');
  const setup = resume && existsSync(configPath)
    ? { configPath, mcpNames: Object.keys(JSON.parse(readFileSync(configPath, 'utf8')).mcp ?? {}), pluginEntry: host.opencode_plugin_entry ? expandHostValue(host.opencode_plugin_entry, hostDir, arm) : undefined }
    : prepareOpencodeHome(home, ws, arm, host, hostDir, agent);
  const env = opencodeEnv(home, setup.configPath, arm, host, hostDir);
  // Servers that ask for it are pre-started over streamable HTTP (outside the measured wall time) and ended with this session's OpenCode process.
  const mcpFile = host.opencode_mcp_config ?? host.mcp_config;
  const mcpPath = mcpFile ? expandHostValue(mcpFile, hostDir, arm) : undefined;
  const specs = opencodeHttpServers(mcpPath);
  const http = specs.length > 0 ? await startHttpServers(specs, env, ws, dir, sfx) : undefined;
  try {
    if (http) rewriteHttpEntries(setup.configPath, mcpPath!, specs, http.urls);
    const out = await driveOpencode(dir, arm, agent, prompt, host, ws, resume, files, abortOnMcpFail, setup, env, http?.notes ?? []);
    if (http) (out.result as any).opencode_mcp_http_start_seconds = Math.round(http.seconds * 10) / 10;
    return out;
  } finally {
    await http?.stop();
  }
}

async function driveOpencode(dir: string, arm: string, agent: AgentConfig, prompt: string, host: ArmHost, ws: string, resume: { session: string; round: number } | undefined, files: { sfx: string; prev: string } | undefined, abortOnMcpFail: boolean, setup: { configPath: string; mcpNames: string[]; pluginEntry?: string }, env: NodeJS.ProcessEnv, notes: string[]): Promise<{ result: AgentResult; mcpFailed: string[]; aborted: boolean }> {
  const sfx = files?.sfx ?? (resume ? `-reply${resume.round}` : '');
  const cmd = process.env.FENCEBENCH_OPENCODE_BIN ?? 'opencode';
  // Always print info logs to agent-stderr.log so we verify MCP server connection and plugin loading.
  const args = ['acp', '--print-logs', '--log-level', process.env.FENCEBENCH_OPENCODE_LOG_LEVEL ?? 'info'];

  const transcriptFile = join(dir, `transcript${sfx}.jsonl`);
  const acpFile = join(dir, `acp${sfx}.jsonl`);
  const stderrFile = join(dir, `agent-stderr${sfx}.log`);
  writeFileSync(transcriptFile, ''); writeFileSync(acpFile, ''); writeFileSync(stderrFile, notes.map((n) => n + '\n').join(''));
  writeFileSync(join(dir, `agent-command${sfx}.json`), JSON.stringify({
    cmd, args, host: 'opencode', model: agent.model, effort: agent.effort, max_turns: agent.max_turns,
    mcp_servers: setup.mcpNames, plugin_entry: setup.pluginEntry ?? null, env_overrides: host.env ?? {},
  }, null, 2));
  const emit = (ev: unknown) => appendFileSync(transcriptFile, JSON.stringify(ev) + '\n');

  const start = Date.now();
  const child = spawn(cmd, args, { cwd: ws, env, stdio: ['pipe', 'pipe', 'pipe'] });
  child.stderr.on('data', (d) => appendFileSync(stderrFile, d));
  let nextId = 0;
  const pending = new Map<number, { res: (v: any) => void; rej: (e: any) => void }>();
  const write = (msg: object) => { appendFileSync(acpFile, JSON.stringify({ dir: 'out', ...msg }) + '\n'); child.stdin.write(JSON.stringify(msg) + '\n'); };
  const request = (method: string, params: object, timeoutMs?: number) => new Promise<any>((res, rej) => {
    const id = ++nextId;
    const t = timeoutMs ? setTimeout(() => { if (pending.delete(id)) rej(new Error(`${method}: no answer in ${timeoutMs / 1000}s`)); }, timeoutMs) : undefined;
    pending.set(id, { res: (v) => { clearTimeout(t); res(v); }, rej: (e) => { clearTimeout(t); rej(e); } });
    write({ jsonrpc: '2.0', id, method, params });
  });
  let exited = false;
  const exitPromise = new Promise<number | null>((r) => child.on('close', (code) => {
    exited = true;
    for (const p of pending.values()) p.rej(new Error(`opencode acp exited (${code})`));
    pending.clear();
    r(code);
  }));

  let sessionId = resume?.session;
  let replaying = false;
  // Message ids carry the run's file suffix: a stalled run and its resumption are parsed as one transcript, where an id is one message.
  let turn = 0; let msgSeq = 0;
  let text = ''; let lastText = ''; let thoughtText = '';
  const tools = new Map<string, { rawName: string; name: string; input: Record<string, any>; out: string; emittedUse: boolean; done: boolean }>();
  let costNow = 0; let costBase: number | undefined;
  let permissionRequests = 0;

  const flushText = () => {
    // Reasoning is kept in the transcript (its own event type, ignored by parseTranscript) so a call written inside it can be found.
    if (thoughtText.trim()) emit({ type: 'opencode_thought', text: thoughtText });
    thoughtText = '';
    if (!text.trim()) { text = ''; return; }
    emit({ type: 'assistant', message: { id: `opencode-msg${sfx}-${++msgSeq}`, model: agent.model, content: [{ type: 'text', text }] } });
    lastText = text; text = ''; turn += 1;
  };

  const emitToolUse = (id: string, t: { rawName: string; name: string; input: Record<string, any>; emittedUse: boolean }) => {
    if (t.emittedUse) return;
    t.emittedUse = true;
    flushText();
    t.name = canonicalOpencodeToolName(t.rawName, t.input);
    t.input = normalizeOpencodeInput(t.name, t.input);
    turn += 1;
    emit({ type: 'assistant', message: { id: `opencode-msg${sfx}-${++msgSeq}`, model: agent.model, content: [{ type: 'tool_use', id, name: t.name, input: t.input, opencode_name: t.rawName }] } });
  };

  const onUpdate = (u: any) => {
    const kind = u?.sessionUpdate;
    if (kind === 'usage_update') {
      const c = Number(u.cost?.amount ?? 0);
      costNow = c;
      if (costBase === undefined) costBase = c;
      return;
    }
    if (replaying) return;
    if (kind === 'agent_message_chunk') { text += contentText(u.content); return; }
    if (kind === 'agent_thought_chunk') { thoughtText += contentText(u.content); return; }
    if (kind === 'tool_call' || kind === 'tool_call_update') {
      const id = String(u.toolCallId);
      let t = tools.get(id);
      if (!t) {
        const rawName = String(u.name ?? u._meta?.tool_name ?? u.title ?? 'tool');
        t = { rawName, name: rawName, input: (u.rawInput && typeof u.rawInput === 'object') ? u.rawInput : {}, out: '', emittedUse: false, done: false };
        tools.set(id, t);
      } else {
        if (u.name && t.rawName === 'tool') t.rawName = String(u.name);
        if (u.rawInput && typeof u.rawInput === 'object' && Object.keys(u.rawInput).length > 0) {
          t.input = u.rawInput;
        }
      }
      // OpenCode sends `tool_call` with status=pending and partial/empty rawInput (e.g. `shell` only has `cwd`),
      // then `tool_call_update` with status=in_progress and full rawInput. Emit tool_use once in_progress or done.
      if (!t.emittedUse && (u.status === 'in_progress' || u.status === 'completed' || u.status === 'failed')) {
        emitToolUse(id, t);
      }
      const delta = contentText(u.content);
      if (delta) t.out += delta;
      if (!t.done && (u.status === 'completed' || u.status === 'failed')) {
        t.done = true;
        if (!t.emittedUse) emitToolUse(id, t);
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
      permissionRequests += 1;
      const opts: any[] = m.params?.options ?? [];
      const opt = opts.find((o) => o.kind === 'allow_always') ?? opts.find((o) => o.kind === 'allow_once') ?? opts[0];
      write({ jsonrpc: '2.0', id: m.id, result: { outcome: opt ? { outcome: 'selected', optionId: opt.optionId } : { outcome: 'cancelled' } } });
      return;
    }
    if (m.id !== undefined) write({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: `client does not provide ${m.method}` } });
  });

  let mcpFailed: string[] = []; let aborted = false;
  let timedOut = false; let stalled = false; let stopReason: string | undefined; let promptUsage: any; let error: string | undefined;
  const stallMs = agentIdleMs();
  let prompting = false;
  const watchdog = setInterval(() => {
    if (!prompting || stalled || exited) return;
    const toolRunning = [...tools.values()].some((t) => !t.done);
    if (!toolRunning && Date.now() - lastActivity > stallMs) {
      stalled = true;
      appendFileSync(stderrFile, `[fencebench] no output from opencode acp for ${Math.round(stallMs / 1000)} s with no tool running: stalled\n`);
      if (sessionId) write({ jsonrpc: '2.0', method: 'session/cancel', params: { sessionId } });
      for (const p of pending.values()) p.rej(new Error('stalled'));
      pending.clear();
    }
  }, Math.max(10, Math.min(15_000, stallMs / 4)));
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
      await request('session/load', { sessionId: resume.session, cwd: ws, mcpServers: [] }, 300_000);
      replaying = false;
    } else {
      const s = await request('session/new', { cwd: ws, mcpServers: [] }, 300_000);
      sessionId = s.sessionId;
      emit({ type: 'system', subtype: 'init', session_id: sessionId, model: agent.model, tools: [], opencode_config_options: (s.configOptions ?? []).map((o: any) => o.id) });
      const modelOpt = (s.configOptions ?? []).find((o: any) => o.id === 'model');
      if (modelOpt && modelOpt.currentValue !== agent.model) {
        await request('session/set_config_option', { sessionId, configId: 'model', value: agent.model }, 60_000);
      }
    }
    mcpFailed = await waitForMcp(setup.mcpNames, stderrFile, () => exited);
    if (mcpFailed.length > 0) {
      appendFileSync(stderrFile, `[fencebench] MCP server(s) failed to connect: ${mcpFailed.join(', ')}${abortOnMcpFail ? ': restarting before the prompt' : ': prompting anyway'}\n`);
      if (abortOnMcpFail) { aborted = true; throw new Error(`mcp connect failed: ${mcpFailed.join(', ')}`); }
    }
    prompting = true; lastActivity = Date.now();
    const r = await request('session/prompt', { sessionId, prompt: [{ type: 'text', text: prompt }] });
    stopReason = r?.stopReason; promptUsage = r?.usage;
  } catch (e: any) {
    error = e?.message ?? String(e);
    appendFileSync(stderrFile, `[fencebench] ${error}\n`);
  }
  clearTimeout(timer); clearInterval(watchdog);
  flushText();
  if (!exited) { child.stdin.end(); child.kill('SIGTERM'); setTimeout(() => { if (!exited) child.kill('SIGKILL'); }, 5_000).unref(); }
  const code = await exitPromise;

  const input = Number(promptUsage?.inputTokens ?? 0);
  const output = Number(promptUsage?.outputTokens ?? 0);
  const cached = Number(promptUsage?.cachedReadTokens ?? 0);
  const thought = Number(promptUsage?.thoughtTokens ?? 0);
  const listed = priceTokens(agent.model, { input, output: output + thought, cache_read: cached, cache_write_5m: 0, cache_write_1h: 0 });
  const reported = Math.max(0, costNow - (costBase ?? 0));
  const cost = listed !== undefined ? listed : reported > 0 ? reported : 0;
  const costSource = listed !== undefined ? 'list_price' : reported > 0 ? 'opencode' : 'none';
  const before = resume ? previousCumulative(dir, files?.prev ?? previousTranscript(resume.round)) : { input: 0, output: 0, cached: 0, thought: 0, cost: 0 };
  const cum = { input: before.input + input, output: before.output + output, cached: before.cached + cached, thought: before.thought + thought, cost: before.cost + cost };
  const terminal = aborted ? 'mcp_connect_failed' : timedOut ? 'timeout' : stalled ? 'stalled' : error ? 'error' : stopReason === 'max_turn_requests' ? 'max_turns' : stopReason ?? 'unknown';

  emit({
    type: 'result', subtype: terminal, terminal_reason: terminal, session_id: sessionId, result: lastText, num_turns: turn,
    total_cost_usd: cum.cost,
    modelUsage: { [agent.model]: { inputTokens: cum.input, outputTokens: cum.output + cum.thought, cacheReadInputTokens: cum.cached, cacheCreationInputTokens: 0, costUSD: cum.cost } },
    permission_denials: [], opencode_cost_source: costSource, opencode_permission_requests: permissionRequests, opencode_cumulative: cum, ...(error ? { error } : {}),
  });

  const parsed = parseTranscript(readFileSync(transcriptFile, 'utf8'));
  // Populate tools_available from verified MCP connections in OpenCode's server log + tools called in the transcript.
  const avail = new Set<string>(parsed.tool_calls.map((c) => c.name));
  const stderrText = existsSync(stderrFile) ? readFileSync(stderrFile, 'utf8') : '';
  const connectedServers = new Set<string>();
  for (const m of stderrText.matchAll(/message="mcp connected"[^\n]*\bserver=([^\s]+)[^\n]*\btools=(\d+)/g)) {
    if (Number(m[2]) > 0) connectedServers.add(m[1]);
  }
  for (const srv of connectedServers) {
    const matched = (host.allowed_tools ?? []).filter((t) => t.includes(`__${srv}__`) || (srv === 'kibi' && /kb_/.test(t)));
    if (matched.length > 0) {
      for (const t of matched) avail.add(t);
    } else {
      avail.add(`mcp__${srv}__connected`);
    }
  }
  // Hindsight's native plugin opens no MCP connection; its own log says when it started in this session on its bank.
  const pluginLog = join(dir, 'opencode-home', '.hindsight', 'coding-agents-logs', 'plugin.log');
  if (existsSync(pluginLog) && /\[opencode2?\] Hindsight is tracking/.test(readFileSync(pluginLog, 'utf8'))) avail.add('hindsight_plugin_loaded');
  parsed.tools_available = [...avail];
  parsed.usage.wall_seconds = Math.round((Date.now() - start) / 1000);
  if (costSource !== 'list_price') parsed.usage.cost_estimated = true;
  delete parsed.usage.cost_mismatch;
  const unparsed = detectUnparsedToolCall(readFileSync(transcriptFile, 'utf8'));
  // Ended by the host's side, not the time budget or a stop reason of the model: the stream went quiet, or the host failed.
  const hostStall = terminal === 'stalled' ? `no output from the model stream for ${Math.round(stallMs / 1000)} s with no tool running` : terminal === 'error' ? `the host failed: ${(error ?? 'unknown error').slice(0, 200)}` : undefined;
  return { result: { code, timed_out: timedOut, ...parsed, session_id: sessionId, ...(unparsed ? { unparsed_tool_call: unparsed } : {}), ...(hostStall ? { stalled: hostStall } : {}) }, mcpFailed, aborted };
}
