# Arm `transcripts`

No decision store. After every agent session the harness writes a dialogue-only log of it to `.sessions/session-NN.md`
in the workspace: the user's request, the agent's answers and the user's replies, verbatim, without tool calls or file
contents. The log is committed with the session's work, after the step is graded, so it is never part of a graded diff.

This is the "raw immutable log, searched at query time" store argued for in "The bitter lesson for agent memory"
(Hatchery, December 2026), restricted to the conversation: Git history is there in every arm. The convention sentence
tells the agent the log exists and to search it before changing behaviour.

Only arcs whose decisions are made inside the arc give this arm anything to find; on arcs whose decisions are seeded
at setup it is the `none` arm.
