/**
 * One chat call to an OpenAI-compatible endpoint, run as a child process so that structured-cli.ts stays synchronous.
 * stdin: { model, system, prompt, effort? }. stdout: the `--output-format json` shape the other judge CLIs print.
 * The endpoint is FENCEBENCH_JUDGE_BASE_URL; the key is in the variable FENCEBENCH_JUDGE_API_KEY_ENV names.
 *
 * The answer is streamed (`stream: true`, server-sent events) over node:http(s), which has no header or idle timeout of its
 * own: a long reasoning generation at high effort sends no response headers for minutes when not streamed, and Node's fetch
 * (undici) gives up after 300 s without them. Limits: FENCEBENCH_JUDGE_TIMEOUT_SECONDS (default 1800) for the whole call, and
 * FENCEBENCH_JUDGE_IDLE_SECONDS (default 300) without any byte from the endpoint, which ends a hung call early so its retry starts.
 * An endpoint that ignores `stream` and answers with plain JSON is read as before.
 */
import { readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { publicUrl } from './served-models.ts';

function print(out: object): void {
  process.stdout.write(JSON.stringify(out));
}

export interface ChatAccumulator { content: string; reasoning: string; model?: string; usage?: unknown; finish?: string }

/** Folds the `data:` lines of an SSE body (or one JSON body, for an endpoint that did not stream) into one answer. */
export function accumulateChat(text: string): ChatAccumulator {
  const acc: ChatAccumulator = { content: '', reasoning: '' };
  const take = (chunk: any) => {
    if (!chunk || typeof chunk !== 'object') return;
    if (chunk.model) acc.model = chunk.model;
    if (chunk.usage) acc.usage = chunk.usage;
    const choice = chunk.choices?.[0];
    if (!choice) return;
    if (choice.finish_reason) acc.finish = choice.finish_reason;
    const d = choice.delta ?? choice.message;
    if (typeof d?.content === 'string') acc.content += d.content;
    const r = d?.reasoning_content ?? d?.reasoning;
    if (typeof r === 'string') acc.reasoning += r;
  };
  const trimmed = text.trim();
  if (trimmed.startsWith('{')) { try { take(JSON.parse(trimmed)); return acc; } catch { /* an SSE body that starts with a brace is not expected; fall through */ } }
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith('data:')) continue;
    const data = line.slice(5).trim();
    if (!data || data === '[DONE]') continue;
    try { take(JSON.parse(data)); } catch { /* a partial or comment line */ }
  }
  return acc;
}

/** Seconds from an environment variable, or the fallback when it is unset or not a positive number. */
export function envSeconds(name: string, fallback: number): number {
  const n = Number(process.env[name] ?? fallback);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/**
 * POST and read the whole body. Two limits: `timeoutMs` for the whole call, and `idleMs` without a single byte from the
 * endpoint (before the headers or between chunks). A hung call is given up on after the idle limit, so its retry starts
 * minutes earlier instead of waiting out the whole-call limit.
 */
export function post(url: URL, headers: Record<string, string>, body: string, timeoutMs: number, idleMs = timeoutMs): Promise<{ status: number; text: string; headers: http.IncomingHttpHeaders }> {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === 'https:' ? https : http;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const clear = () => { clearTimeout(timer); clearTimeout(idle); };
    const req = lib.request(url, { method: 'POST', headers: { ...headers, 'content-length': String(Buffer.byteLength(body)) } }, (res) => {
      armIdle();
      const parts: Buffer[] = [];
      res.on('data', (c: Buffer) => { parts.push(c); armIdle(); });
      res.on('end', () => { clear(); resolve({ status: res.statusCode ?? 0, text: Buffer.concat(parts).toString('utf8'), headers: res.headers }); });
      res.on('error', (e) => { clear(); reject(e); });
    });
    function armIdle() {
      clearTimeout(idle);
      idle = setTimeout(() => req.destroy(new Error(`no data from the endpoint for ${Math.round(idleMs / 1000)} s`)), idleMs);
    }
    const timer = setTimeout(() => req.destroy(new Error(`no complete answer within ${Math.round(timeoutMs / 1000)} s`)), timeoutMs);
    armIdle();
    req.on('error', (e) => { clear(); reject(e); });
    req.end(body);
  });
}

/** What LiteLLM's response headers name about the deployment that answered; undefined behind another server. */
export function litellmHeaders(headers: http.IncomingHttpHeaders): { model_id?: string; api_base?: string; response_cost_usd?: number } | undefined {
  const one = (name: string) => { const v = headers[name]; return typeof v === 'string' && v ? v : undefined; };
  const id = one('x-litellm-model-id'), base = one('x-litellm-model-api-base'), cost = Number(one('x-litellm-response-cost') ?? NaN);
  const out = { ...(id ? { model_id: id } : {}), ...(base ? { api_base: publicUrl(base) } : {}), ...(Number.isFinite(cost) ? { response_cost_usd: cost } : {}) };
  return Object.keys(out).length ? out : undefined;
}

async function main(): Promise<void> {
  const { model, system, prompt, effort } = JSON.parse(readFileSync(0, 'utf8'));
  const base = process.env.FENCEBENCH_JUDGE_BASE_URL?.replace(/\/$/, '');
  if (!base) return print({ type: 'error', message: 'FENCEBENCH_JUDGE_BASE_URL is not set' });
  const key = process.env[process.env.FENCEBENCH_JUDGE_API_KEY_ENV ?? 'OPENAI_API_KEY'];
  const timeoutMs = envSeconds('FENCEBENCH_JUDGE_TIMEOUT_SECONDS', 1800) * 1000;
  const idleMs = Math.min(envSeconds('FENCEBENCH_JUDGE_IDLE_SECONDS', 300) * 1000, timeoutMs);
  const body = JSON.stringify({
    model, temperature: Number(process.env.FENCEBENCH_JUDGE_TEMPERATURE ?? 0), stream: true, stream_options: { include_usage: true },
    // A runaway generation streams without end, so neither limit above stops it early; a token cap does (a cut-off answer is an error and is retried).
    max_tokens: envSeconds('FENCEBENCH_JUDGE_MAX_TOKENS', 32768),
    ...(effort ? { reasoning_effort: effort } : {}), messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
  });
  const r = await post(new URL(`${base}/chat/completions`), { 'content-type': 'application/json', accept: 'text/event-stream, application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) }, body, timeoutMs, idleMs);
  if (r.status < 200 || r.status >= 300) {
    let err: unknown = r.text;
    try { const j = JSON.parse(r.text); err = j?.error ?? j; } catch { /* keep the text */ }
    return print({ type: 'error', message: `HTTP ${r.status}: ${JSON.stringify(err ?? '').slice(0, 150)}` });
  }
  const acc = accumulateChat(r.text);
  if (acc.finish === 'length') return print({ type: 'error', message: 'answer cut off at the token limit' });
  if (!acc.finish) return print({ type: 'error', message: 'the stream ended before the answer was complete' });
  print({ type: 'result', result: acc.content, model: acc.model, served: litellmHeaders(r.headers), usage: acc.usage, total_cost_usd: 0 });
}

if (import.meta.main) main().catch((e) => print({ type: 'error', message: String(e?.cause ?? e) }));
