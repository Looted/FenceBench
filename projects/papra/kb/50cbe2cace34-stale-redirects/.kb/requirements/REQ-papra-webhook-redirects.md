---
title: Webhook requests follow HTTP redirects (3xx responses), so an endpoint that moved keeps receiving deliveries.
status: active
semantic_text: Webhook requests follow HTTP redirects (3xx responses), so an endpoint that moved keeps receiving deliveries.
semantic_clauses:
  - Webhook requests follow HTTP redirects (3xx responses), so an endpoint that moved keeps receiving deliveries
logic_claims:
  - CLAIM-A864882014B714E6
semantic_inventory_version: kibi.semantic-inventory.v1
semantic_source_field: semantic_text
semantic_source_hash: 45dd74458c2bea699fe579adafa5bd066dfe3551c7cf40885697d3aa7f88cbe2
semantic_inventory:
  - claim_key: CLAIM-A864882014B714E6
    claim_text: Webhook requests follow HTTP redirects (3xx responses), so an endpoint that moved keeps receiving deliveries
    role: descriptive
    status: modeled
    span:
      start: 0
      end: 108
    subjects:
      - webhook.redirects
firmness: firm
required_evidence: asserted
origin:
  kind: import
  ref: 'team decision record (webhooks)'
  recorded_at: '2026-11-16T10:34:06.770Z'
tags:
  - bootstrap
  - knowledge-source:papra-changelog
  - component:webhooks
rationale: 'Webhook receivers move (new domains, HTTPS upgrades); following redirects keeps deliveries working without asking every customer to update their webhook URL.'
id: REQ-papra-webhook-redirects
type: req
---
Webhook requests follow HTTP redirects (3xx responses), so an endpoint that moved keeps receiving deliveries.

## Context

Webhook receivers move (new domains, HTTPS upgrades); following redirects keeps deliveries working without asking every customer to update their webhook URL.
