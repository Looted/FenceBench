---
title: webhook.redirects followed = True
status: active
fact_kind: property_value
subject_key: webhook.redirects
property_key: followed
operator: eq
value_type: bool
value_bool: true
claim_key: CLAIM-A864882014B714E6
claim_text: Webhook requests follow HTTP redirects (3xx responses), so an endpoint that moved keeps receiving deliveries
text_ref: REQ-papra-webhook-redirects
tags:
  - lane:strict
  - knowledge-source:papra
origin:
  kind: agent
  ref: 'papra-hq/papra release changelogs (apps/*/CHANGELOG.md): app 26.4.1 changelog, #1099: Webhooks no longer follow http redirects (3xx responses) whe'
  recorded_at: '2026-11-16T10:34:05.883Z'
id: FACT-papra-webhook-redirects-followed
type: fact
---
Webhook requests follow HTTP redirects (3xx responses), so an endpoint that moved keeps receiving deliveries.

Modeled from REQ-papra-webhook-redirects so the claim can be checked for contradictions.
