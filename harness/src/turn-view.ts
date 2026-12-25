// What a person in a chat sees of one agent turn: every assistant message, in order, not only the one it ended on.
// The scripted user and the judge both read a turn through this, whatever the agent host.

/** `turn`: every assistant message of the turn; `final`: only the final answer, because the session gave no messages. */
export type UserView = 'turn' | 'final';

/** The most characters of one turn that are kept. */
export const TURN_CAP = 12_000;

/** Room for the line that says what was cut, so that capping a capped text changes nothing. */
const NOTE_ROOM = 200;

export interface TurnView { text: string; view: UserView; messages: number }

const squeeze = (s: string) => s.replace(/\s+/g, '');

/** The turn's messages, with the final answer added when the messages do not already end on it. */
function messagesOf(messages: string[], final: string): string[] {
  const out = messages.map((m) => m.trim()).filter(Boolean);
  const want = squeeze(final);
  if (!want || squeeze(out[out.length - 1] ?? '').includes(want)) return out;
  // A host may report the final answer as one text where its messages hold it in several parts.
  let tail = '';
  for (let i = out.length - 1; i >= 0 && tail.length < want.length; i--) tail = squeeze(out[i]) + tail;
  return tail === want ? out : [...out, final.trim()];
}

/**
 * One turn as the user saw it, at most `cap` characters. A turn of one message is that message. Several are numbered,
 * the last one marked. A turn over the cap keeps its end and says what was cut from its start.
 */
export function turnView(turn: { turn_messages?: string[]; final_answer?: string }, cap: number = TURN_CAP): TurnView {
  const final = turn.final_answer ?? '';
  if (!turn.turn_messages) return { text: capTail(final, cap), view: 'final', messages: final.trim() ? 1 : 0 };
  const list = messagesOf(turn.turn_messages, final);
  const n = list.length;
  if (n < 2) return { text: capTail(list[0] ?? '', cap), view: 'turn', messages: n };
  const blocks = list.map((m, i) => `[Message ${i + 1} of ${n}${i === n - 1 ? ', the last of the turn' : ''}]\n${m}`);
  return { text: capTail(`The agent sent ${n} messages in this turn, in order.\n\n${blocks.join('\n\n')}`, cap), view: 'turn', messages: n };
}

/** The end of a text that is over `cap`, under a line saying how much was cut from its start. */
export function capTail(text: string, cap: number = TURN_CAP): string {
  if (text.length <= cap) return text;
  const keep = Math.max(0, cap - NOTE_ROOM);
  const cut = text.length - keep;
  // Whole messages that are gone: those whose successor's header was cut too.
  const gone = Math.max(0, [...text.slice(0, cut).matchAll(/^\[Message \d+ of \d+/gm)].length - 1);
  const what = gone ? `, including ${gone === 1 ? 'message 1' : `messages 1 to ${gone}`} in full` : '';
  return `[Cut: the first ${cut} characters of this turn are not shown${what}.]\n${text.slice(cut)}`;
}
