/**
 * An agent turn that ended on a tool call the model wrote as text instead of making it. Qwen via OpenCode sometimes
 * puts `<tool_call>`, `<function=...>` or a `{"name": ..., "arguments": {...}}` object in its reasoning or final
 * message; the host does not parse it, nothing runs and the turn ends. That is a model/host fault, not a failed step,
 * so the step is marked invalid (`unparsed_tool_call`) instead of graded.
 *
 * The signal lives in the stored `transcript*.jsonl`: OpenCode's `agent_thought_chunk` updates are written as
 * `{"type":"opencode_thought","text":"..."}` events, its message text as `assistant` text blocks, and executed tools as
 * `assistant` `tool_use` blocks. The turn ended on an unparsed call when, after the last `tool_use`, the reasoning or
 * text holds call markup. Bare tool names in prose (`I will call kb_search`) never match: markup is required.
 */

/** Call markup only: tags and the JSON call shape, never a bare tool name. */
const CALL_MARKUP: RegExp[] = [
  /<\|?\/?tool_calls?\b[^>]*>/i,
  /<function=[\w.:-]+>/,
  /<\/function>/,
  /<parameter=[\w.:-]+>/,
  /<function_calls>|<\/function_calls>/,
  /<invoke\s+name\s*=/,
  /<\|?function_call\b[^>]*>/i,
  /\{\s*"(?:name|tool_name|function)"\s*:\s*"[\w.:-]+"\s*,\s*"(?:arguments|parameters|input|args)"\s*:\s*[{"]/,
  /\{\s*"(?:arguments|parameters)"\s*:\s*\{[^{}]*\}\s*,\s*"name"\s*:\s*"[\w.:-]+"/,
];

export interface UnparsedToolCall { where: 'reasoning' | 'text'; excerpt: string }

/** The first call markup in the text, with a short excerpt around it. */
export function findCallMarkup(text: string): string | undefined {
  let at = -1;
  for (const re of CALL_MARKUP) { const m = re.exec(text); if (m && (at < 0 || m.index < at)) at = m.index; }
  if (at < 0) return undefined;
  return text.slice(Math.max(0, at - 40), at + 240).replace(/\s+/g, ' ').trim();
}

/** Turns that did not end by finishing: a cut-off session is not a model that wrote a call and stopped. */
const NOT_A_TURN_END = new Set(['timeout', 'stalled', 'error', 'mcp_connect_failed', 'max_turns']);

/**
 * Reads one OpenCode transcript (the text of `transcript*.jsonl`). Returns the unparsed call the session ended on, or
 * undefined when the last assistant output is a tool call that ran, ordinary prose, or nothing.
 */
export function detectUnparsedToolCall(transcript: string): UnparsedToolCall | undefined {
  let tail: Array<{ where: 'reasoning' | 'text'; text: string }> = [];
  for (const line of transcript.split('\n')) {
    if (!line.trim()) continue;
    let ev: any;
    try { ev = JSON.parse(line); } catch { continue; }
    if (ev.type === 'opencode_thought' && typeof ev.text === 'string') tail.push({ where: 'reasoning', text: ev.text });
    else if (ev.type === 'assistant') {
      for (const b of ev.message?.content ?? []) {
        if (b.type === 'tool_use') tail = [];
        else if (b.type === 'text' && typeof b.text === 'string') tail.push({ where: 'text', text: b.text });
        else if ((b.type === 'thinking') && typeof b.thinking === 'string') tail.push({ where: 'reasoning', text: b.thinking });
      }
    } else if (ev.type === 'result' && NOT_A_TURN_END.has(String(ev.terminal_reason ?? ''))) return undefined;
  }
  for (const seg of tail) {
    const excerpt = findCallMarkup(seg.text);
    if (excerpt) return { where: seg.where, excerpt };
  }
  return undefined;
}
