// A minimal MCP client for arm setup scripts: seed a store, or export it, through the tool's own MCP server.
//   node mcp-client.ts <calls.jsonl> <results.jsonl> -- <command> [args...]      stdio server
//   node mcp-client.ts <calls.jsonl> <results.jsonl> --url <http://.../mcp> [--header 'K: V']...   streamable HTTP server
// Each line of calls.jsonl is { "name": <tool>, "arguments": {...} }; each line of results.jsonl is the call's
// result ({ content, structuredContent, isError }) or { error }. Exits non-zero when any call errors and
// FENCEBENCH_MCP_ALLOW_ERRORS is unset. Not a general MCP library.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const argv = process.argv.slice(2);
const [callsFile, resultsFile] = argv;
if (!callsFile || !resultsFile) throw new Error('usage: mcp-client.ts <calls.jsonl> <results.jsonl> (-- <command> [args...] | --url <url> [--header "K: V"]...)');
const calls = readFileSync(callsFile, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
const rest = argv.slice(2);
const timeoutMs = Number(process.env.FENCEBENCH_MCP_TIMEOUT_MS ?? 600_000);

type Rpc = (method: string, params?: object, notify?: boolean) => Promise<any>;

function stdioClient(command: string, args: string[]): { rpc: Rpc; close: () => void } {
  const child = spawn(command, args, { stdio: ['pipe', 'pipe', 'inherit'] });
  const pending = new Map<number, (v: any) => void>();
  let next = 0;
  createInterface({ input: child.stdout }).on('line', (line) => {
    let msg: any;
    try { msg = JSON.parse(line); } catch { return; }
    if (msg.id !== undefined && pending.has(msg.id)) { pending.get(msg.id)!(msg); pending.delete(msg.id); }
  });
  child.on('exit', (code) => { for (const r of pending.values()) r({ error: { message: `server exited (${code})` } }); pending.clear(); });
  const rpc: Rpc = (method, params = {}, notify = false) => {
    if (notify) { child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, params }) + '\n'); return Promise.resolve(undefined); }
    const id = ++next;
    return new Promise((resolve) => {
      const t = setTimeout(() => { pending.delete(id); resolve({ error: { message: `${method}: no answer in ${timeoutMs / 1000}s` } }); }, timeoutMs);
      pending.set(id, (v) => { clearTimeout(t); resolve(v); });
      child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  };
  return { rpc, close: () => { child.stdin.end(); setTimeout(() => child.kill('SIGTERM'), 2000).unref(); } };
}

function httpClient(url: string, headers: Record<string, string>): { rpc: Rpc; close: () => void } {
  let session: string | undefined;
  let next = 0;
  const rpc: Rpc = async (method, params = {}, notify = false) => {
    const body = notify ? { jsonrpc: '2.0', method, params } : { jsonrpc: '2.0', id: ++next, method, params };
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers, ...(session ? { 'mcp-session-id': session } : {}) },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    session = r.headers.get('mcp-session-id') ?? session;
    if (notify) return undefined;
    const text = await r.text();
    if (!r.ok) return { error: { message: `HTTP ${r.status}: ${text.slice(0, 500)}` } };
    if ((r.headers.get('content-type') ?? '').includes('text/event-stream')) {
      // The last JSON-RPC message on the stream that answers this request.
      const msgs = text.split('\n').filter((l) => l.startsWith('data:')).map((l) => { try { return JSON.parse(l.slice(5)); } catch { return undefined; } });
      return msgs.reverse().find((m) => m && m.id === (body as any).id) ?? { error: { message: 'no answer on the event stream' } };
    }
    return JSON.parse(text);
  };
  return { rpc, close: () => {} };
}

let client: { rpc: Rpc; close: () => void };
if (rest[0] === '--') client = stdioClient(rest[1], rest.slice(2));
else if (rest[0] === '--url') {
  const headers: Record<string, string> = {};
  for (let i = 2; i < rest.length; i += 2) if (rest[i] === '--header') { const [k, ...v] = rest[i + 1].split(':'); headers[k.trim()] = v.join(':').trim(); }
  client = httpClient(rest[1], headers);
} else throw new Error('expected -- <command> or --url <url>');

const init = await client.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'fencebench-setup', version: '1' } });
if (init?.error) throw new Error(`initialize failed: ${init.error.message}`);
await client.rpc('notifications/initialized', {}, true);
const out: string[] = [];
let failed = 0;
for (const c of calls) {
  const r = await client.rpc('tools/call', { name: c.name, arguments: c.arguments ?? {} });
  if (r?.error || r?.result?.isError) failed++;
  out.push(JSON.stringify(r?.error ? { error: r.error } : r.result));
}
writeFileSync(resultsFile, out.join('\n') + (out.length ? '\n' : ''));
client.close();
if (failed && !process.env.FENCEBENCH_MCP_ALLOW_ERRORS) { console.error(`${failed} of ${calls.length} MCP calls failed; see ${resultsFile}`); process.exit(1); }
console.log(`${calls.length} MCP calls, ${failed} failed`);
