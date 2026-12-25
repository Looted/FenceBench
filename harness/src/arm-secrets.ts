/**
 * Credentials that only one arm may see. An arm names them in host.json `secret_env`; for every other arm they are
 * removed from the environment, so an operator's key never changes what another arm's tools do. For the arm that has
 * one, its value is masked in the files a run leaves behind, since the agent's shell can print its environment.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ArmHost } from './types.ts';

export const ARM_SECRETS = ['TYPESAFE_API_KEY'];

/** Values taken out of an environment, to put back for an arm that may see them (one process can set up several arms). */
const held = new Map<string, string>();
/** Every value met, so that each of them is masked. */
const seen = new Set<string>();

const hold = (env: NodeJS.ProcessEnv) => { for (const name of ARM_SECRETS) if (env[name]) { held.set(name, env[name]!); seen.add(env[name]!); } };

/** Leaves in `env` only the secrets this arm names. Changes `env` and returns it. */
export function scopeSecrets(env: NodeJS.ProcessEnv, host: ArmHost): NodeJS.ProcessEnv {
  hold(env);
  for (const name of ARM_SECRETS) {
    if (host.secret_env?.includes(name) && held.has(name)) env[name] = held.get(name);
    else delete env[name];
  }
  return env;
}

/** Secret values worth masking: anything shorter could match ordinary text. */
const values = () => {
  for (const name of ARM_SECRETS) if (process.env[name]) seen.add(process.env[name]!);
  return [...seen].filter((v) => v.length >= 8);
};

export function redactText(text: string): string {
  return values().reduce((t, v) => t.replaceAll(v, '*'.repeat(v.length)), text);
}

export function redactValue<T>(value: T): T {
  return value === undefined ? value : JSON.parse(redactText(JSON.stringify(value))) as T;
}

/**
 * Masks secret values in every file under `dirs`, byte for byte at the same length, so binary files (a session
 * database) stay readable. Symlinks, installed packages and git's own objects are left alone.
 */
export function redactSecrets(dirs: string[]): void {
  const needles = values().map((v) => Buffer.from(v));
  if (!needles.length) return;
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules' && e.name !== '.git') walk(path); continue; }
      if (!e.isFile()) continue;
      let data: Buffer;
      try { data = readFileSync(path); } catch { continue; }
      let found = false;
      for (const n of needles) for (let i = data.indexOf(n); i >= 0; i = data.indexOf(n, i + n.length)) { data.fill('*', i, i + n.length); found = true; }
      if (found) writeFileSync(path, data);
    }
  };
  for (const dir of dirs) if (existsSync(dir)) walk(dir);
}
