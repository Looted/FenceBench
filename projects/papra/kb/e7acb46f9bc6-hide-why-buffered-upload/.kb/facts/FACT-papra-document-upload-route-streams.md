---
title: document.upload route_streams_upload = True
status: active
fact_kind: property_value
subject_key: document.upload
property_key: route_streams_upload
operator: eq
value_type: bool
value_bool: true
claim_key: CLAIM-0607A28847804592
claim_text: The upload route passes a file on as a stream
text_ref: REQ-file-uploads-are-handled-as-streams-end-to-F1A1D5B6
tags:
  - lane:strict
  - knowledge-source:papra
origin:
  kind: agent
  ref: 'papra-hq/papra merged pull requests: #472'
  recorded_at: '2026-11-15T21:45:28.175Z'
id: FACT-papra-document-upload-route-streams
type: fact
---
The upload route passes a file on as a stream.

Modeled from REQ-file-uploads-are-handled-as-streams-end-to-F1A1D5B6 so the claim can be checked for contradictions.
