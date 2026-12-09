/**
 * Kibi's anonymous usage telemetry must not count benchmark runs as real usage. `KIBI_TELEMETRY_INTERNAL=1` marks
 * the events as internal (honoured by Kibi releases that have it) and `KIBI_TELEMETRY_CHANNEL=agent-test` sets the
 * events' channel (honoured by earlier releases too). Every process the harness starts gets both, whatever the arm
 * or worker host: they only affect Kibi's own telemetry, and arms without Kibi ignore them.
 */
export const KIBI_TELEMETRY_ENV: Readonly<Record<string, string>> = Object.freeze({
  KIBI_TELEMETRY_INTERNAL: '1',
  KIBI_TELEMETRY_CHANNEL: 'agent-test',
});

/** `env` with the telemetry markers set (a copy; they win over anything already there, including an arm's `env`). */
export function withKibiTelemetry<T extends Record<string, string | undefined>>(env: T): T & Record<string, string> {
  return { ...env, ...KIBI_TELEMETRY_ENV };
}
