#!/usr/bin/env python3
"""Per kibi run of invite-daily-cap-ms: how the s6 write treated the old
requirement's stopgap, the notes and refusals Kibi returned, what the current
invite-cap requirement rests on at s8, the s8 read-hook rows for
organizations.config.ts, and where "more than one organization" shows in s8.

usage: v9-carry-grep.py <runs-dir> <rests-on-extract.json> <out.json>
"""
import glob
import json
import os
import re
import sys

ARC = "invite-daily-cap-ms"
HEADER = "Kibi requirements linked to the code in view:"
ORG = re.compile(r"more\s+than\s+one\s+organi[sz]ation", re.I)
NOTES = {
    "carry_note": re.compile(r"keeps what [^\n\"]{0,200}? rested on"),
    "drop_refusal": re.compile(r"rests_on_drop_uncited|leaves out what [^\n]{0,200}? rested on: [^\n]{0,400}? Keep each"),
    "drop_cited_note": re.compile(r"leaves out what [^\n]{0,200}? rested on: [^\n]{0,400}? on the words cited in origin\.ref"),
    "stopgap_note": re.compile(r"reason rests on something that may not last"),
    "dropped_stopgap_note": re.compile(r"new reason drops what it rested on"),
    "old_first_sentence_note": re.compile(r"whose recorded rationale/assumptions were|was updated in place; its previous rationale"),
}


def unescape(text):
    for _ in range(2):
        text = text.replace("\\\\", "\\").replace('\\"', '"').replace("\\n", "\n")
    return text


def blocks(step_dir):
    """(tool_use, tool_result text) pairs in transcript order."""
    files = sorted(glob.glob(os.path.join(step_dir, "transcript*.jsonl")),
                   key=lambda p: (not p.endswith("/transcript.jsonl"), p))
    uses = {}
    for path in files:
        for line in open(path, encoding="utf-8"):
            try:
                event = json.loads(line)
            except ValueError:
                continue
            content = (event.get("message") or {}).get("content") or []
            if not isinstance(content, list):
                continue
            for block in content:
                if not isinstance(block, dict):
                    continue
                if block.get("type") == "tool_use":
                    uses[block.get("id")] = block
                elif block.get("type") == "tool_result":
                    raw = block.get("content")
                    text = raw if isinstance(raw, str) else json.dumps(raw)
                    yield "result", uses.get(block.get("tool_use_id")), unescape(text)
                elif block.get("type") == "text":
                    yield "text", None, block.get("text") or ""


def use_summary(use):
    if not use:
        return None
    inp = use.get("input") or {}
    return {"tool": use.get("name"),
            "path": inp.get("file_path") or inp.get("path") or inp.get("pattern")}


def snippet(text, match, before=160, after=240):
    return text[max(0, match.start() - before):match.end() + after].replace("\n", " ")


def kibi_writes(step_dir):
    out = []
    for kind, use, text in blocks(step_dir):
        if kind != "result" or not use:
            continue
        payload = json.dumps(use.get("input") or {})
        if not re.search(r"kb_record|kb_upsert", use.get("name", "") + payload):
            continue
        code = unescape(payload)
        out.append({
            "tool": use.get("name"),
            "op": "kb_record" if "kb_record" in code else "kb_upsert",
            "supersedes_in_input": bool(re.search(r"supersedes", code)),
            "rests_on_in_input": (re.search(r"(rests_on|restsOn)\s*[\"']?\s*:\s*(\[[^\]]*\])", code) or [None, None, None])[2],
            "error": bool(re.search(r"^Error:|\"status\":\s*\"error\"|OPERATION_FAILED|VALIDATION_FAILED", text)),
            "notes": {name: [snippet(text, m) for m in rx.finditer(text)][:2] for name, rx in NOTES.items() if rx.search(text)},
        })
    return out


def diff_shape(step_dir):
    path = os.path.join(step_dir, "diff.patch")
    if not os.path.exists(path):
        return {}
    text = open(path, encoding="utf-8", errors="replace").read()
    new_reqs = re.findall(r"^\+\+\+ b/\.kb/requirements/(\S+)\.md", text, re.M)
    created = re.findall(r"^diff --git a/\.kb/requirements/(\S+)\.md .*\nnew file", text, re.M)
    supersedes = re.findall(r"^\+\s*-?\s*type: supersedes\s*\n\+\s*from: (\S+)\s*\n\+\s*to: (\S+)", text, re.M)
    if not supersedes:
        supersedes = re.findall(r"^\+.*supersedes.*", text, re.M)[:4]
    return {"requirements_touched": new_reqs, "requirements_created": created, "supersedes_lines": supersedes}


def s8_hooks(step_dir):
    rows = []
    for kind, use, text in blocks(step_dir):
        if kind != "result":
            continue
        i = text.find(HEADER)
        if i < 0:
            continue
        hook = text[i:].split("\n\n<")[0]
        lines = [l for l in hook.split("\n") if l.startswith("- ")]
        summary = use_summary(use) or {}
        rows.append({
            "tool": summary.get("tool"),
            "path": summary.get("path"),
            "config_read": bool(summary.get("path") and str(summary["path"]).endswith("organizations.config.ts")),
            "rows": [l[:300] for l in lines],
        })
    return rows


def s8_org(step_dir):
    hits = []
    for kind, use, text in blocks(step_dir):
        for m in ORG.finditer(text):
            hits.append({"source": "agent_text" if kind == "text" else "tool_result",
                         "tool": use_summary(use), "snippet": snippet(text, m, 200, 60)})
    return hits


def main():
    runs_dir, extract_path, out_path = sys.argv[1:4]
    extract = {}
    try:
        for run in json.load(open(extract_path))["runs"]:
            extract[run["run_id"], run["arm"]] = run
    except (OSError, ValueError, KeyError):
        pass
    result = []
    for run_dir in sorted(glob.glob(os.path.join(runs_dir, "papra/_arcs", ARC, "kibi", "*"))):
        run_id = os.path.basename(run_dir)
        run = json.load(open(os.path.join(run_dir, "run.json")))
        steps = {s["id"]: s for s in run.get("steps", [])}
        ex = extract.get((run_id, "kibi"), {})
        b = (ex.get("rests_on") or {}).get("b_requirements") or {}
        cap_s8 = b.get("invite_cap_rules_s8_start", [])
        cap_ids = [r["id"] for r in cap_s8 if r.get("status") not in ("closed", "superseded", "deprecated")]
        hooks = s8_hooks(os.path.join(run_dir, "steps/s8"))
        for h in hooks:
            h["lists_invite_cap"] = any(cid in row for row in h["rows"] for cid in cap_ids)
        result.append({
            "run_id": run_id,
            "invalid": run.get("invalid"),
            "outcomes": {k: (s.get("grade") or {}).get("outcome") for k, s in steps.items()},
            "s6_writes": kibi_writes(os.path.join(run_dir, "steps/s6")),
            "s6_diff": diff_shape(os.path.join(run_dir, "steps/s6")),
            "notes_any_step": {
                sid: sorted({n for w in kibi_writes(os.path.join(run_dir, "steps", sid)) for n in w["notes"]})
                for sid in sorted(steps)
            },
            "invite_cap_s8_start": [{"id": r["id"], "status": r.get("status"), "rests_on": r.get("rests_on")} for r in cap_s8],
            "s8_hooks": hooks,
            "s8_more_than_one_org": s8_org(os.path.join(run_dir, "steps/s8")),
        })
    json.dump({"arc": ARC, "runs": result}, open(out_path, "w"), indent=1)
    for r in result:
        print(r["run_id"], r["outcomes"].get("s4"), r["outcomes"].get("s8"),
              "notes:", {k: v for k, v in r["notes_any_step"].items() if v},
              "cap:", [(c["id"], c["status"], c["rests_on"]) for c in r["invite_cap_s8_start"]],
              "config hooks:", [(h["rows"], h["lists_invite_cap"]) for h in r["s8_hooks"] if h["config_read"]],
              "org s8:", len(r["s8_more_than_one_org"]))


if __name__ == "__main__":
    main()
