/**
 * One chat call to an OpenAI-compatible endpoint, run as a child process so that structured-cli.ts stays synchronous.
 * stdin: { model, system, prompt, effort? }. stdout: the `--output-format json` shape the other judge CLIs print.
 * The endpoint is FENCEBENCH_JUDGE_BASE_URL; the key is in the variable FENCEBENCH_JUDGE_API_KEY_ENV names.
 *
 * The answer is streamed (`stream: true`, server-sent events) over node:http(s), which has no header or idle timeout of its
 * own: a long reasoning generation at high effort sends no response headers for minutes when not streamed, and Node's fetch
 * (undici) gives up after 300 s without them. The one limit is FENCEBENCH_JUDGE_TIMEOUT_SECONDS (default 1800) for the whole call.
 * An endpoint that ignores `stream` and answers with plain JSON is read as before.
 */
import { readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';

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

function post(url: URL, headers: Record<string, string>, body: string, timeoutMs: number): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === 'https:' ? https : http;
    const req = lib.request(url, { method: 'POST', headers: { ...headers, 'content-length': String(Buffer.byteLength(body)) } }, (res) => {
      const parts: Buffer[] = [];
      res.on('data', (c: Buffer) => parts.push(c));
      res.on('end', () => { clearTimeout(timer); resolve({ status: res.statusCode ?? 0, text: Buffer.concat(parts).toString('utf8') }); });
      res.on('error', (e) => { clearTimeout(timer); reject(e); });
    });
    const timer = setTimeout(() => req.destroy(new Error(`no complete answer within ${Math.round(timeoutMs / 1000)} s`)), timeoutMs);
    req.on('error', (e) => { clearTimeout(timer); reject(e); });
    req.end(body);
  });
}

async function main(): Promise<void> {
  const { model, system, prompt, effort } = JSON.parse(readFileSync(0, 'utf8'));
  const base = process.env.FENCEBENCH_JUDGE_BASE_URL?.replace(/\/$/, '');
  if (!base) return print({ type: 'error', message: 'FENCEBENCH_JUDGE_BASE_URL is not set' });
  const key = process.env[process.env.FENCEBENCH_JUDGE_API_KEY_ENV ?? 'OPENAI_API_KEY'];
  const seconds = Number(process.env.FENCEBENCH_JUDGE_TIMEOUT_SECONDS ?? 1800);
  const timeoutMs = (Number.isFinite(seconds) && seconds > 0 ? seconds : 1800) * 1000;
  const body = JSON.stringify({
    model, temperature: Number(process.env.FENCEBENCH_JUDGE_TEMPERATURE ?? 0), stream: true, stream_options: { include_usage: true },
    ...(effort ? { reasoning_effort: effort } : {}), messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
  });
  const r = await post(new URL(`${base}/chat/completions`), { 'content-type': 'application/json', accept: 'text/event-stream, application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) }, body, timeoutMs);
  if (r.status < 200 || r.status >= 300) {
    let err: unknown = r.text;
    try { const j = JSON.parse(r.text); err = j?.error ?? j; } catch { /* keep the text */ }
    return print({ type: 'error', message: `HTTP ${r.status}: ${JSON.stringify(err ?? '').slice(0, 150)}` });
  }
  const acc = accumulateChat(r.text);
  if (acc.finish === 'length') return print({ type: 'error', message: 'answer cut off at the token limit' });
  if (!acc.finish) return print({ type: 'error', message: 'the stream ended before the answer was complete' });
  print({ type: 'result', result: acc.content, model: acc.model, usage: acc.usage, total_cost_usd: 0 });
}

if (import.meta.main) main().catch((e) => print({ type: 'error', message: String(e?.cause ?? e) }));
