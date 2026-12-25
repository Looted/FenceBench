import { readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { sh } from './shell.ts';
import { logServedResponse } from './served-models.ts';
import type { ModelRole } from './types.ts';

export type StructuredCliKind = 'claude' | 'grok' | 'openai';

export function resolveStructuredCli(): { kind: StructuredCliKind; bin: string } {
  const raw = (process.env.FENCEBENCH_JUDGE_CLI ?? 'claude').trim();
  const base = basename(raw).toLowerCase();
  if (base === 'grok' || base === 'cursor-agent') return { kind: 'grok', bin: raw };
  if (base === 'openai') return { kind: 'openai', bin: process.execPath };
  return { kind: 'claude', bin: raw || 'claude' };
}

/**
 * Extracts a JSON object from a model text reply that may be bare JSON, wrapped
 * in markdown ```json fences, or preceded/followed by brief prose.
 */
export function extractJsonObject(text: string): Record<string, unknown> | undefined {
  const trimmed = text.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
  } catch { /* fall through */ }

  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) {
    try {
      const parsed = JSON.parse(fence[1].trim());
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch { /* fall through */ }
  }

  const first = trimmed.indexOf('{');
  const last = trimmed.lastIndexOf('}');
  if (first >= 0 && last > first) {
    try {
      const parsed = JSON.parse(trimmed.slice(first, last + 1));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
    } catch { /* fall through */ }
  }
  return undefined;
}

/**
 * The effort name the OpenAI-compatible endpoint is sent. The OpenCode worker's provider config calls the endpoint's top
 * level `xhigh` when the harness says `high` (opencode.ts); the judge follows it, so one word means one level for both.
 */
export function openaiEffort(effort: string): string {
  return effort === 'high' ? 'xhigh' : effort;
}

const JSON_ONLY = 'Output ONLY a single raw JSON object matching the requested JSON Schema. No prose, no markdown fences.';

/** The prompt with its JSON Schema appended, for a model that is not given the schema natively. */
export function withSchemaBlock(prompt: string, schema: object): string {
  const schemaBlock = [
    '',
    '## Required JSON Schema',
    'Respond with ONLY a single raw JSON object that conforms strictly to the following JSON Schema.',
    'Do not include markdown code fences, commentary, or any text outside the JSON object.',
    '```json',
    JSON.stringify(schema),
    '```',
    '',
  ].join('\n');
  return `${prompt}\n${schemaBlock}`;
}

export interface StructuredCliOptions {
  promptFile: string;
  schema: object;
  model: string;
  cwd: string;
  timeoutMs: number;
  env?: NodeJS.ProcessEnv;
  rawOutputPath?: string;
  /** Reasoning effort: claude `--effort`, an OpenAI-compatible endpoint `reasoning_effort`; the grok CLI has no such option. */
  effort?: string;
  /** Who is calling: what the endpoint's answer names about the served model is logged under this role in `cwd`. */
  role?: ModelRole;
}

export interface StructuredCliResult {
  structured?: Record<string, unknown>;
  cost_usd: number;
  error?: string;
  cli: StructuredCliKind;
}

/**
 * Runs a single structured-JSON LLM call through either `claude -p` (default,
 * using native `--json-schema`) or `grok -p` (Grok Build / Cursor CLI, which
 * does not support `--json-schema` on Cursor-managed inference, so the schema
 * is appended to the prompt and the JSON object is extracted from `result`).
 * `FENCEBENCH_JUDGE_CLI=openai` sends the same prompt to an OpenAI-compatible
 * endpoint instead (openai-structured.ts).
 */
export function runStructuredCliOnce(opts: StructuredCliOptions): StructuredCliResult {
  const { kind, bin } = resolveStructuredCli();
  const env = opts.env ?? process.env;

  let cmd: string;
  let input: string | undefined;
  if (kind === 'openai') {
    cmd = `${JSON.stringify(bin)} ${JSON.stringify(join(import.meta.dirname, 'openai-structured.ts'))}`;
    input = JSON.stringify({ model: opts.model, ...(opts.effort ? { effort: openaiEffort(opts.effort) } : {}), system: JSON_ONLY, prompt: withSchemaBlock(readFileSync(opts.promptFile, 'utf8'), opts.schema) });
  } else if (kind === 'grok') {
    const grokPromptPath = `${opts.promptFile}.grok.md`;
    writeFileSync(grokPromptPath, withSchemaBlock(readFileSync(opts.promptFile, 'utf8'), opts.schema));
    const args = [
      '-p',
      '--output-format', 'json',
      '--model', opts.model,
      '--max-turns', '1',
      '--no-memory',
      '--no-plan',
      '--no-subagents',
      '--disable-web-search',
      '--tools', '',
      '--system-prompt-override', JSON_ONLY,
    ];
    cmd = `${JSON.stringify(bin)} ${args.map((a) => JSON.stringify(a)).join(' ')} < ${JSON.stringify(grokPromptPath)}`;
  } else {
    const args = [
      '-p',
      '--output-format', 'json',
      '--model', opts.model,
      '--max-turns', '4',
      '--no-session-persistence',
      '--tools', '',
      ...(opts.effort ? ['--effort', opts.effort] : []),
      '--json-schema', JSON.stringify(opts.schema),
    ];
    cmd = `${JSON.stringify(bin)} ${args.map((a) => JSON.stringify(a)).join(' ')} < ${JSON.stringify(opts.promptFile)}`;
  }

  const r = sh(cmd, { quiet: true, timeoutMs: opts.timeoutMs, env, cwd: opts.cwd, input });
  if (opts.rawOutputPath) writeFileSync(opts.rawOutputPath, r.stdout);

  try {
    const out = JSON.parse(r.stdout);
    const cost_usd = typeof out.total_cost_usd === 'number' ? out.total_cost_usd : 0;
    if (opts.role && kind === 'openai' && out.type === 'result') logServedResponse(opts.cwd, opts.role, { model: out.model, ...out.served });
    if (out.is_error || out.type === 'error') {
      const msg = typeof out.message === 'string'
        ? out.message
        : typeof out.result === 'string'
          ? out.result
          : JSON.stringify(out.errors ?? out.subtype ?? 'error');
      return { cost_usd, error: `${kind} error: ${msg.slice(0, 200)}`, cli: kind };
    }
    const structured =
      (out.structured_output && typeof out.structured_output === 'object' ? out.structured_output as Record<string, unknown> : undefined)
      ?? (typeof out.result === 'string' ? extractJsonObject(out.result) : undefined)
      ?? (typeof out.text === 'string' ? extractJsonObject(out.text) : undefined);
    if (structured) return { structured, cost_usd, cli: kind };
    return {
      cost_usd,
      error: `no structured output (${out.subtype ?? 'unknown'}: ${(out.errors ?? []).join('; ').slice(0, 160)})`,
      cli: kind,
    };
  } catch (e) {
    return { cost_usd: 0, error: `${kind} output unparseable: ${String(e).slice(0, 200)}`, cli: kind };
  }
}
