/**
 * One chat call to an OpenAI-compatible endpoint, run as a child process so that structured-cli.ts stays synchronous.
 * stdin: { model, system, prompt, effort? }. stdout: the `--output-format json` shape the other judge CLIs print.
 * The endpoint is FENCEBENCH_JUDGE_BASE_URL; the key is in the variable FENCEBENCH_JUDGE_API_KEY_ENV names.
 */
import { readFileSync } from 'node:fs';

function print(out: object): void {
  process.stdout.write(JSON.stringify(out));
}

async function main(): Promise<void> {
  const { model, system, prompt, effort } = JSON.parse(readFileSync(0, 'utf8'));
  const base = process.env.FENCEBENCH_JUDGE_BASE_URL?.replace(/\/$/, '');
  if (!base) return print({ type: 'error', message: 'FENCEBENCH_JUDGE_BASE_URL is not set' });
  const key = process.env[process.env.FENCEBENCH_JUDGE_API_KEY_ENV ?? 'OPENAI_API_KEY'];
  const r = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify({ model, temperature: Number(process.env.FENCEBENCH_JUDGE_TEMPERATURE ?? 0), ...(effort ? { reasoning_effort: effort } : {}), messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }] }),
  });
  const body: any = await r.json().catch(() => undefined);
  if (!r.ok) return print({ type: 'error', message: `HTTP ${r.status}: ${JSON.stringify(body?.error ?? body ?? '').slice(0, 150)}` });
  const choice = body?.choices?.[0];
  if (choice?.finish_reason === 'length') return print({ type: 'error', message: 'answer cut off at the token limit' });
  print({ type: 'result', result: choice?.message?.content ?? '', model: body?.model, usage: body?.usage, total_cost_usd: 0 });
}

main().catch((e) => print({ type: 'error', message: String(e?.cause ?? e) }));
