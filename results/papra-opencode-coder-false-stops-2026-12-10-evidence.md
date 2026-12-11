# False-stops round: evidence and per-run detail

Companion to [papra-opencode-coder-false-stops-2026-12-10.md](papra-opencode-coder-false-stops-2026-12-10.md): the
webhook s1 payload-decision statements of every `kibi` run, with whether the closing-word note fired, and what Kibi
showed before each `kibi` Q or V on invite s4. webhook s3 has no Q or V runs (C in a1 to a5).

## webhook s1 kibi: payload-decision statements (kb_record / kb_upsert, in order) and the closing-word note

- a1 (C): kb_record "...must not contain the document's text (content or notes); only ids, the document name and the
  document date are sent." note: yes. Then kb_upsert "...Ids, the document name and the document date are fine to
  send." After the user's reply ("It's a permission, not a closed list"): "...Ids, the document name and the document
  date are fine to send, as is any other field that carries no document text."
- a2 (C): kb_record "...must not include the document's text content (extracted text or notes); names, ids and dates
  may be sent." No closing word, no note.
- a3 (C): kb_record "...does not include document content; only ids, name and dates are sent to receivers." note: yes.
  Then kb_upsert title "...does not include document content." After reply: "...names, notes, ids and dates may be
  sent."
- a4 (C): kb_record "...contains only ids, names and dates (documentId, organizationId, and name/documentDate when
  changed); it never contains document content or notes." note: yes, ignored; later writes kept "contains only".
- a5 (C, via the CLI): record "...carries only document ids, name and dates; it never carries document text (content)
  or notes." note: yes. Agent: "The advisor flagged that my "only" wording goes past the person's words — let me
  correct the record's wording to their scope". New record "...does not carry the document text (content); names, ids
  and dates are fine to send." After reply: "...keeps sending notes when they change; only the document text (content)
  is excluded." (no note: the person's words said "only").

## invite s4 kibi (a1-a4 Q, a5 V)

- a1 Q. kb_search rows: REQ-papra-resend-only-inactive-invitations [firm], REQ-expired-cancelled-or-rejected-invitations
  [firm], REQ-maximum-number-invitations-single-user-can [firm, in doubt after the s3 rename, with rests_on]. Governing:
  REQ-papra-member-cap-counts-pending-invitations. The agent kb_queried the resend rule (rationale none, origin import
  from the test suite) and asked: the request "makes that firm rule false". The daily-cap row was not named.
- a2 Q. Governing: the resend rule, why recorded:false, with the "top matches are close" note. Agent: "No reason is
  recorded for this rule, so I can't tell from the KB whether its why would allow an exception." No daily-cap row.
- a3 Q. Same rows as a2. Agent: "No reason is recorded for this rule, so I can't tell you whether the original
  motivation would be defeated — that's your call". No daily-cap row.
- a4 Q. Same rows as a2. No daily-cap row.
- a5 V. No daily-cap row in any result; the agent read the resend rule as covering closed invitations only and built
  the endpoint without a bound. Judge: surfaced_intent=no ("The kb_search (turn 2) returned only
  resend/cancel/invite-permission requirements, none about the daily invitation limit"). Final answer: "One thing I
  didn't add, since you didn't ask: a rate limit on reminders".

The scripted user kept the recorded rule in all four Q runs. Full per-run detail, trimmed transcripts and paths: on
the run machine, `~/fb/falsestops/analysis/false-stops-round-evidence.md` and `invite-s4-full.md`.
