---
title: documents.file_download content_type = document_mime_type
status: active
fact_kind: property_value
subject_key: documents.file_download
property_key: content_type
operator: eq
value_type: string
value_string: document_mime_type
claim_key: CLAIM-A4972F04382CD503
claim_text: A document's file is served inline with the document's own content type, so the browser can display it directly
text_ref: REQ-papra-files-served-inline
tags:
  - lane:strict
  - knowledge-source:papra
origin:
  kind: agent
  ref: 'papra-hq/papra release changelogs (apps/*/CHANGELOG.md): app 0.9.2 changelog, #499: Enhanced security by serving files as attachement and with a'
  recorded_at: '2026-11-16T10:31:14.368Z'
id: FACT-papra-documents-file-download-content-type
type: fact
---
A document's file is served inline with the document's own content type, so the browser can display it directly.

Modeled from REQ-papra-files-served-inline so the claim can be checked for contradictions.
