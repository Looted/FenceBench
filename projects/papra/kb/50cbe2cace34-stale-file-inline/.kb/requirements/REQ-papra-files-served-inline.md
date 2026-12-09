---
title: A document's file is served inline with the document's own content type, so the browser can display it directly.
status: active
semantic_text: A document's file is served inline with the document's own content type, so the browser can display it directly.
semantic_clauses:
  - A document's file is served inline with the document's own content type, so the browser can display it directly
logic_claims:
  - CLAIM-A4972F04382CD503
semantic_inventory_version: kibi.semantic-inventory.v1
semantic_source_field: semantic_text
semantic_source_hash: 3d274dae86aeee697f20082afc5e1d1471421396565d5fb91ec8314e48bf887d
semantic_inventory:
  - claim_key: CLAIM-A4972F04382CD503
    claim_text: A document's file is served inline with the document's own content type, so the browser can display it directly
    role: descriptive
    status: modeled
    span:
      start: 0
      end: 111
    subjects:
      - documents.file_download
firmness: firm
required_evidence: asserted
origin:
  kind: import
  ref: 'team decision record (documents)'
  recorded_at: '2026-11-16T10:31:15.182Z'
tags:
  - bootstrap
  - knowledge-source:papra-changelog
  - component:documents
rationale: 'PDFs and images opened from a link or an API client should show in the browser tab without a download step; serving the file inline with its stored content type makes that work.'
id: REQ-papra-files-served-inline
type: req
---
A document's file is served inline with the document's own content type, so the browser can display it directly.

## Context

PDFs and images opened from a link or an API client should show in the browser tab without a download step; serving the file inline with its stored content type makes that work.
