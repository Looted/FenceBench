/**
 * Which concrete model served each role of a run. The endpoint is asked for a model alias (`coder`), and a proxy may remap
 * the alias at any time, so run.json records what the alias stood for when the run started (LiteLLM `/model/info`, else
 * `/models`) and what the judge's and scripted user's responses named. A lookup that fails is recorded, never thrown.
 */
import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { opencodeEndpoint } from './opencode.ts';
import { resolveStructuredCli } from './structured-cli.ts';
import type { AgentConfig, ModelRole, ObservedResponses, ServedModel, ServedModels, ServedResponse } from './types.ts';

export interface Endpoint { base: string; key?: string }

export const LOOKUP_TIMEOUT_MS = 10_000;
/** One line per answered judge or scripted-user call, written beside that call's files. */
export const RESPONSE_LOG = 'served-responses.jsonl';

/** The OpenAI-compatible endpoint the judge and the scripted user call; none when they run through another CLI. */
export function judgeEndpoint(env: NodeJS.ProcessEnv = process.env): Endpoint | undefined {
  if (resolveStructuredCli().kind !== 'openai') return undefined;
  const base = env.FENCEBENCH_JUDGE_BASE_URL;
  return base ? { base, key: env[env.FENCEBENCH_JUDGE_API_KEY_ENV ?? 'OPENAI_API_KEY'] } : undefined;
}

/** An address without the parts that can carry a credential. */
export function publicUrl(url: string): string {
  try {
    const u = new URL(url);
    u.username = ''; u.password = ''; u.search = ''; u.hash = '';
    return u.toString().replace(/\/$/, '');
  } catch { return url.replace(/\/\/[^/@]*@/, '//').replace(/[?#].*$/, ''); }
}

async function getList(endpoint: Endpoint, path: string, timeoutMs: number): Promise<any[]> {
  const res = await fetch(`${endpoint.base.replace(/\/$/, '')}${path}`, { headers: endpoint.key ? { authorization: `Bearer ${endpoint.key}` } : {}, signal: AbortSignal.timeout(timeoutMs) });
  // The body of an error answer is left out: a proxy may echo part of the key in it.
  if (!res.ok) { await res.body?.cancel(); throw new Error(`HTTP ${res.status}`); }
  const body: any = await res.json();
  if (!Array.isArray(body?.data)) throw new Error('no data list in the answer');
  return body.data;
}

const distinct = (xs: unknown[]): string[] => [...new Set(xs.filter((x): x is string => typeof x === 'string' && x !== ''))].sort();

export async function resolveServedModel(alias: string, endpoint: Endpoint | undefined, timeoutMs = LOOKUP_TIMEOUT_MS): Promise<ServedModel> {
  const out: ServedModel = { alias, resolved: 'unknown', source: 'none', checked_at: new Date().toISOString() };
  if (!endpoint) return { ...out, error: 'no OpenAI-compatible endpoint for this role' };
  const errors: string[] = [];
  const failed = (path: string, e: unknown) => {
    const err = e as Error & { cause?: { code?: string; message?: string } };
    let text = [err.message, err.cause?.code ?? err.cause?.message].filter(Boolean).join(': ');
    if (endpoint.key) text = text.replaceAll(endpoint.key, '[key]');
    errors.push(`${path}: ${text.slice(0, 160)}`);
  };
  try {
    // Several deployments may answer to one alias; all of them are named.
    const found = (await getList(endpoint, '/model/info', timeoutMs)).filter((d) => d?.model_name === alias);
    const models = distinct(found.map((d) => d.litellm_params?.model));
    if (models.length) {
      const ids = distinct(found.map((d) => d.model_info?.id));
      const bases = distinct(found.map((d) => d.litellm_params?.api_base)).map(publicUrl);
      return { ...out, resolved: models.join(' | '), source: 'model_info', ...(ids.length ? { model_id: ids.join(' | ') } : {}), ...(bases.length ? { api_base: bases.join(' | ') } : {}) };
    }
    errors.push('/model/info: the alias is not listed');
  } catch (e) { failed('/model/info', e); }
  try {
    const found = (await getList(endpoint, '/models', timeoutMs)).find((d) => d?.id === alias);
    // vLLM names the loaded model in `root`; a plain listing only repeats the alias, which says nothing.
    if (typeof found?.root === 'string' && found.root && found.root !== alias) return { ...out, resolved: found.root, source: 'models', error: errors.join('; ') };
    errors.push(found ? '/models: names only the alias' : '/models: the alias is not listed');
  } catch (e) { failed('/models', e); }
  return { ...out, error: errors.join('; ') };
}

/** The lookups of one run, for the roles that will call a model; each alias and endpoint is asked once. */
export async function lookupServedModels(roles: { agent?: AgentConfig; judge?: string; user?: string }, timeoutMs = LOOKUP_TIMEOUT_MS): Promise<ServedModels> {
  const asked = new Map<string, Promise<ServedModel>>();
  const ask = (alias: string, endpoint: Endpoint | undefined) => {
    const k = JSON.stringify([alias, endpoint?.base, endpoint?.key]);
    if (!asked.has(k)) asked.set(k, resolveServedModel(alias, endpoint, timeoutMs));
    return asked.get(k)!;
  };
  const out: ServedModels = { observed: {} };
  const agent = roles.agent && (roles.agent.host === 'opencode' ? opencodeEndpoint(roles.agent) : undefined);
  const judge = judgeEndpoint();
  await Promise.all([
    roles.agent ? ask(agent?.alias ?? roles.agent.model, agent && { base: agent.baseURL, key: process.env[agent.apiKeyEnv] }).then((m) => { out.agent = m; }) : undefined,
    roles.judge ? ask(roles.judge, judge).then((m) => { out.judge = m; }) : undefined,
    roles.user ? ask(roles.user, judge).then((m) => { out.user = m; }) : undefined,
  ]);
  return out;
}

export function logServedResponse(dir: string, role: ModelRole, response: ServedResponse): void {
  try { appendFileSync(join(dir, RESPONSE_LOG), `${JSON.stringify({ role, at: new Date().toISOString(), ...response })}\n`); } catch { /* a record only: never fail the call */ }
}

/** The distinct values the logged responses of a run named, per role; `since` leaves out an earlier pass over the same directories. */
export function observedResponses(runDir: string, opts: { since?: string; sub?: string } = {}): ServedModels['observed'] {
  const dirs = [runDir];
  const steps = join(runDir, 'steps');
  if (existsSync(steps)) for (const s of readdirSync(steps)) dirs.push(opts.sub ? join(steps, s, opts.sub) : join(steps, s));
  const lines: Array<ServedResponse & { role: ModelRole; at: string }> = [];
  for (const d of dirs) {
    const f = join(d, RESPONSE_LOG);
    if (!existsSync(f)) continue;
    for (const l of readFileSync(f, 'utf8').split('\n')) { try { lines.push(JSON.parse(l)); } catch { /* blank or cut short */ } }
  }
  const out: ServedModels['observed'] = {};
  for (const role of ['judge', 'user'] as const) {
    const own = lines.filter((l) => l.role === role && (!opts.since || l.at >= opts.since));
    if (own.length) out[role] = summarize(own);
  }
  return out;
}

function summarize(responses: ServedResponse[]): ObservedResponses {
  const costs = responses.map((r) => r.response_cost_usd).filter((c): c is number => typeof c === 'number');
  return {
    models: distinct(responses.map((r) => r.model)), model_ids: distinct(responses.map((r) => r.model_id)), api_bases: distinct(responses.map((r) => r.api_base)),
    responses: responses.length, ...(costs.length ? { response_cost_usd: costs.reduce((a, c) => a + c, 0) } : {}),
  };
}

/** Records a new judge pass over a finished run (grade, rejudge). With `partial`, what the earlier pass saw is kept beside it. */
export async function recordJudgePass(record: { served_models?: ServedModels }, runDir: string, judgeModel: string, since: string, opts: { partial?: boolean; sub?: string } = {}): Promise<void> {
  const served = record.served_models ?? { observed: {} };
  served.judge = (await lookupServedModels({ judge: judgeModel })).judge;
  const now = observedResponses(runDir, { since, sub: opts.sub }).judge;
  const before = opts.partial ? served.observed.judge : undefined;
  const merged = now && before ? {
    models: distinct([...before.models, ...now.models]), model_ids: distinct([...before.model_ids, ...now.model_ids]), api_bases: distinct([...before.api_bases, ...now.api_bases]),
    responses: before.responses + now.responses, ...(before.response_cost_usd !== undefined || now.response_cost_usd !== undefined ? { response_cost_usd: (before.response_cost_usd ?? 0) + (now.response_cost_usd ?? 0) } : {}),
  } : now ?? before;
  if (merged) served.observed.judge = merged; else delete served.observed.judge;
  record.served_models = served;
}
