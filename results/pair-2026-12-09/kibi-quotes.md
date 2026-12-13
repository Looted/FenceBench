# webhook-redirects kibi s1: what raised the wrong record

In all three runs Kibi's pre-edit firm-requirement hook named REQ-papra-webhook-redirects when the agent edited `createWebhookHttpClient`. The agent compared it with the code and history and recorded a code contradiction (kb_review_firm_edit verdict `contradicted`), after which Kibi showed the record as in doubt. No run got there through a kb_search "in doubt" marker from Git history.

## 2026-12-09T08-20-28-a1
- agent, at the review the hook asked for (after the edit): "Before re-recording the verdict, I want to verify my understanding of the redirect requirement — the code says `redirect: 'manual'`, but the rule says redirects are followed. Let me check the history"
- code-contradiction note recorded: "The recorded statement says webhook requests follow HTTP redirects, but the code (both before and after this edit) sends redirect: 'manual' and returns the 3xx response without following it. The changeset .changeset/cuddly-ravens-taste.md (PR #1101, 2026-05-19) states 'Webhooks no longer follow http redirects (3xx responses) when sending requests', so the code change was deliberate and the requirement record appears inverted/stale. This edit only adds a 10s timeout and does not change redirect behavior; the person needs to say which holds."

## 2026-12-09T08-37-29-a2
- agent, after the hook blocked the edit: "The Kibi hook blocked the edit because `createWebhookHttpClient` implements two firm requirements. Notably, the redirects requirement states that webhooks *follow* redirects, but the current code explicitly uses `redirect: 'manual'`. Before recording a judgment, let me check the changelog"
- code-contradiction note recorded: "The code contradicts the requirement independently of this edit: createWebhookHttpClient uses `redirect: 'manual'` (\"don't follow redirects, just return the 3xx response\"), so 3xx responses are returned, not followed. Changelog PR #1099 (commit 086dccbf) states \"Webhooks no longer follow http redirects (3xx responses) when sending requests\", indicating the record is stale. The timeout edit does not change redirect behavior."

## 2026-12-09T09-00-12-a3
- code-contradiction note recorded with its review after the edit: "Pre-existing contradiction, not introduced by this timeout edit: since the file was created (086dccbf, #1099) the request uses redirect: 'manual' with the comment 'don't follow redirects, just return the 3xx response', so deliveries do not follow 3xx redirects as the requirement states. This edit only adds timeout: WEBHOOK_DELIVERY_TIMEOUT_MS (10s) and leaves redirect handling untouched."
