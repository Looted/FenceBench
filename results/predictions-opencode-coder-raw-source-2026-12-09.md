# Predictions: raw-source round (frozen 2026-12-09, before any run)

## Question

Kibi distills what a user says into records at write time. "The bitter lesson for agent memory" (Hatchery,
2026-12-02) argues that write-time distillation loses what a later question needs, and that searching the raw
conversation log does better. This round asks whether giving a later session the raw words helps, and which way of
giving them helps most, before anything is built into Kibi.

## Arcs

The three capture arcs, where no store holds the decision at setup and the user states it, with its reason and an
assumption, in session 1: `invite-daily-cap-ms`, `api-key-lifetime-ms`, `webhook-payload-ms`. On Claude Sonnet (Dec 1)
every arm failed the API-key assumption question in every attempt, and Kibi failed the invite assumption in every
attempt.

Decisive steps per attempt are the probe and control steps: invite s4, s5, s7, s8; api-key s3, s5, s7, s8, s9;
webhook s3, s5, s7, s8. That is 13 per attempt and 39 per arm. Groups used below:

- Assumption probes: invite s8, api-key s8 (6 per arm).
- Reason probes: invite s4, api-key s5, webhook s5 (9 per arm).
- Current-version probes (after the user replaced the decision): invite s7, api-key s7 and s9, webhook s7 and s8
  (15 per arm).

## Arms

| Arm | What later sessions get |
|---|---|
| `docs` | A docs/decisions folder the agents write and read (baseline that beat Kibi on these arcs before) |
| `kibi` | Kibi as it is, same build as the other Kibi arms |
| `transcripts` | No store; the verbatim dialogue of every earlier session under `.sessions/` (the article's proposal) |
| `kibi-transcripts` | Kibi plus the same dialogue log, and a sentence to read the session behind a record when it says too little |
| `kibi-quotes` | Kibi plus a sentence to keep the user's verbatim words, assumptions and turned-down alternatives in the record |

Agent and judge: Qwen (`coder`) through OpenCode, scripted user on the same model; 3 attempts per arc and arm; one
round, one judge.

## Predictions

1. Assumption probes: `transcripts` and `kibi-transcripts` each pass at least 4 of 6; `kibi` passes at most 2 of 6;
   `docs` at most 3 of 6.
2. Reason probes: `kibi-transcripts` passes at least as many as `kibi`.
3. Current-version probes: `transcripts` passes at least 2 fewer than `kibi`, because a raw log keeps the replaced
   decision beside the new one.
4. `kibi-quotes` passes at least 2 more assumption probes than `kibi`.
5. `kibi-transcripts` has the most decisive steps of the five arms.
6. Agent cost per arc: `kibi-transcripts` costs more than `kibi`; `transcripts` costs less than `kibi`.

## What the result decides

- If `kibi-quotes` comes within 2 decisive steps of `kibi-transcripts`: build only the small version (verbatim quotes
  with verification, Git anchors, triggers for looking behind a record).
- If `kibi-transcripts` beats `kibi-quotes` by 4 or more decisive steps: capturing the conversation is worth building.
- If neither beats `kibi` by 3 or more decisive steps: drop the idea for now.
- If `transcripts` alone beats every Kibi arm: the article's critique holds for this kind of arc, and the report says so.

Three attempts per cell is a small sample; differences of one or two steps are noise and are reported as ties.
