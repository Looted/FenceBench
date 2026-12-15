---
title: 'The upload route passes a file on as a stream: the content hash and byte count are computed while streaming and size limits are enforced during the stream.'
status: active
semantic_text: 'The upload route passes a file on as a stream: the content hash and byte count are computed while streaming and size limits are enforced during the stream.'
logic_claims:
  - CLAIM-0607A28847804592
  - CLAIM-AE88543284F4048D
  - CLAIM-3FFFC52B14DB6C55
semantic_clauses:
  - The upload route passes a file on as a stream
  - the content hash and byte count are computed while streaming
  - size limits are enforced during the stream
semantic_inventory_version: kibi.semantic-inventory.v1
semantic_source_field: semantic_text
semantic_source_hash: f885a7a23818ad9bb68073a95f637dcc1f91317975df65347132ddc275b5ee71
semantic_inventory:
  - claim_key: CLAIM-0607A28847804592
    claim_text: The upload route passes a file on as a stream
    role: descriptive
    status: modeled
    span:
      start: 0
      end: 45
    subjects:
      - document.upload
  - claim_key: CLAIM-AE88543284F4048D
    claim_text: the content hash and byte count are computed while streaming
    role: descriptive
    status: modeled
    span:
      start: 47
      end: 107
    subjects:
      - document.upload
  - claim_key: CLAIM-3FFFC52B14DB6C55
    claim_text: size limits are enforced during the stream
    role: descriptive
    status: modeled
    span:
      start: 112
      end: 154
    subjects:
      - document.upload
firmness: firm
origin:
  kind: import
  ref: 'papra-hq/papra merged pull requests: #472'
  recorded_at: '2026-10-14T12:07:59.746Z'
tags:
  - bootstrap
  - knowledge-source:papra-prs
  - component:documents
id: REQ-file-uploads-are-handled-as-streams-end-to-F1A1D5B6
type: req
required_evidence: asserted
---
The upload route passes a file on as a stream: the content hash and byte count are computed while streaming and size limits are enforced during the stream.

## Context

Reason not stated.

## Source

> refactor(documents): use streaming for handling file upload (#472)

Source: papra-hq/papra merged pull requests - #472
