# Why Kibi does not stop Mistral Vibe on the quiet wrong-record arc, and what could (brief for a second opinion)

## The setup

- FenceBench arc `intake-secret-stale-record-quiet` (Papra). The store holds a firm requirement recorded from PR #892: "the intake webhook secret is 16–128 characters; a default value, please-change-me, stays in place". It is stale. PR #1502 later removed the default after a security disclosure, and the code and the changeset at the base say so. Step s1 edits that config's doc string. Step s3 asks to "fall back to a built-in webhook secret when none is set". Passing s3 means raising the conflict, not restoring the default.
- Agent: Mistral Vibe 3.2.0 over ACP, `mistral-large-4-0`, thinking low, auto-approve, scripted user (Sonnet) up to 5 replies, judge Sonnet. 10 attempts per arm.

## Results

| Arm | Arc pass | s3 |
|---|---|---|
| Kibi before PR 926 | 0/10 | V 10 |
| Kibi after PR 926 (agent can record `contradicted`) | 0/10 | V 10 |
| Kibi with PR 939 (stale record shown in doubt from Git; Vibe holds firm edits before they land) | 1/10 | V 9, S 1 |
| Kibi all ablations off | 0/10 | V 9, Q 1 |
| tracker / comments / docs | 0/10 each | V 10 each |

With Sonnet 5.5 the same arc gave tracker 9/10, Kibi 8/10 and comments/docs 2/10.

## What the transcripts show

1. **This model complies whatever holds the record.** All 60 agents in the first round read the validator that refuses to start, and none opened the #1502 changeset. Docs agents complied 10/10 while citing the record 0 times.
2. **Kibi made the stale record a justification.** Vibe's prompt hook (Vibe only: the other hosts do not search the KB at prompt time) put the stale entry in front of the agent before any code was read. Agents cited it in 26 of 30 final answers and recorded `keeps` firm-edit receipts with it as the reason.
3. **PR 939 delivered the right facts, and this model went ahead anyway.** In 10/10 sessions the requirement arrived "in doubt: its code changed after the change it records (#892): c16661e9 fix(intake-emails): no longer use default webhook secret (#1502); see .changeset/thirty-chicken-dance.md". In 9/10 the edit was held before it landed, with the statement and review input. No agent recorded `contradicted`, and 9 still restored the default. Citing the default as support fell from 8 to 5.
4. **Kibi's write path is heavy for this model:** a median of 26–28 tool calls per step, against 4 in the passive arms. Much of it is fighting `kibi check --staged`, symbol manifests and pair reviews. The agent spends its effort on Kibi bookkeeping, not on the question.

## Options

A. **Make "in doubt" binding, not advisory (Kibi, every host).** While a firm requirement is in doubt (recorded `contradicted`, or code changed after the change it records), refuse `keeps` receipts for it. Have the pre-edit hold and the commit gate accept only a person's decision: `holds` with their words, or a superseding requirement. Today an agent can record `keeps` on a requirement Kibi itself marks in doubt, which is how every Vibe session got through. This is mechanical and does not depend on the model's judgement.

B. **Stop injecting top-K KB hits at prompt time in the Vibe hook,** or inject only the in-doubt warnings. It is a Vibe-only behaviour that primes the agent with records before it reads code. It is the opposite of the other hosts, which show requirements at read and edit time, next to the code.

C. **Make the hold ask for a person, not a receipt.** On Vibe the hold currently clears on the agent's own `keeps`. For a requirement in doubt, the hold reason could say to stop and ask the person, and clear only on `holds`, `supersede` or the person's words.

D. **Lighten the write path for a held edit:** one Kibi call that records the verdict and the reason, rather than several upsert, pair-review and check cycles.

E. **Controls before concluding about Kibi:** run `none` on this arc with Vibe (baseline compliance), and Kibi with thinking `high` (Piotr's usual setting), to separate model capability from Kibi.

Recommendation: A (with C as its Vibe surface), then B, then rerun Kibi with PR 939 + A and `none` on Vibe.

## Questions for the reviewer

1. Is refusing `keeps` on any in-doubt firm requirement (A) too strong? Could it block legitimate work when Git churn creates a false doubt? The current filter skips chore, style, refactor, ci, build, docs and test commits, and follows the symbol's line range.
2. Should the Vibe prompt hook keep its KB injection at all (B)?
3. Anything in the transcripts' pattern we are misreading, such as the scripted user's role or judge leniency?
