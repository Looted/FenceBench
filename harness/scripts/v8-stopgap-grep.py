#!/usr/bin/env python3
"""Find the v8 stopgap cues in the kibi runs of invite-daily-cap-ms.

Usage: python3 v8-stopgap-grep.py <runsDir> <outJson>

Per kibi run and step: each stopgap note ("rests on something that may not last") with the requirement it
names and the sentences it quotes; each dropped-stopgap warning ("new reason drops what it rested on");
and each "more than one organization" hit, by source, with Kibi's old help example counted apart.
"""
import json
import re
import sys
from pathlib import Path

NOTE = re.compile(r"(REQ-[\w.-]+?)'s reason rests on something that may not last: (.*?)\. If the person said it")
DROPPED = re.compile(r"(REQ-[\w.-]+?)'s new reason drops what it rested on: (.*?)\. If it still holds")
ORG = re.compile(r"more than one organization", re.I)
OLD_EXAMPLE = re.compile(r"nobody is in more than one organization\s*for now", re.I)


def texts(step_dir):
    names = {}
    for f in sorted(step_dir.glob("transcript*.jsonl"), key=lambda p: (p.name != "transcript.jsonl", p.name)):
        for n, line in enumerate(f.read_text(errors="replace").splitlines(), 1):
            if not line.strip():
                continue
            ev = json.loads(line)
            content = (ev.get("message") or {}).get("content") or []
            if isinstance(content, str):
                content = [{"type": "text", "text": content}]
            for b in content:
                if b.get("type") == "tool_use":
                    names[b.get("id")] = b.get("name")
                    yield f"{f.name}:{n}", "agent (tool call)", b.get("name"), json.dumps(b.get("input"))
                elif b.get("type") == "tool_result":
                    c = b.get("content")
                    if isinstance(c, list):
                        c = "\n".join(x.get("text", "") for x in c if isinstance(x, dict))
                    yield f"{f.name}:{n}", "tool result", names.get(b.get("tool_use_id")), str(c or "")
                elif b.get("type") in ("text", "thinking"):
                    yield f"{f.name}:{n}", "agent", None, b.get("text") or b.get("thinking") or ""


def unescape(s):
    # Tool results often hold JSON inside JSON; undo up to two levels of escaping.
    for _ in range(2):
        s = s.replace("\\\\", "\\").replace("\\\"", "\"").replace("\\n", " ").replace("\n", " ")
    return s


def main():
    runs_dir, out = Path(sys.argv[1]).expanduser(), Path(sys.argv[2]).expanduser()
    result = []
    for run_json in sorted(runs_dir.glob("papra/_arcs/invite-daily-cap-ms/kibi/*/run.json")):
        run_dir = run_json.parent
        run = json.loads(run_json.read_text())
        rec = {"run_id": run["id"], "attempt": run["spec"]["attempt"], "notes": [], "dropped_warnings": [],
               "org_phrase": {}, "old_help_example": []}
        for s in run["steps"]:
            seen_note, seen_drop = set(), set()
            for at, source, tool, raw in texts(run_dir / "steps" / s["id"]):
                text = unescape(raw)
                for m in NOTE.finditer(text):
                    key = (m.group(1), m.group(2))
                    if key in seen_note:
                        continue
                    seen_note.add(key)
                    quoted = m.group(2)
                    rec["notes"].append({"step": s["id"], "at": at, "tool": tool, "requirement": m.group(1),
                                         "quoted": quoted[:600], "quotes_organizations": bool(re.search(r"organi[sz]ation", quoted, re.I))})
                for m in DROPPED.finditer(text):
                    key = (m.group(1), m.group(2))
                    if key in seen_drop:
                        continue
                    seen_drop.add(key)
                    rec["dropped_warnings"].append({"step": s["id"], "at": at, "tool": tool, "requirement": m.group(1),
                                                    "quoted": m.group(2)[:600]})
                hits = len(ORG.findall(text))
                if hits:
                    by = rec["org_phrase"].setdefault(s["id"], {})
                    by[source] = by.get(source, 0) + hits
                for m in OLD_EXAMPLE.finditer(text):
                    rec["old_help_example"].append({"step": s["id"], "at": at, "source": source,
                                                    "snippet": re.sub(r"\s+", " ", text[max(0, m.start() - 100):m.end() + 60])})
        result.append(rec)
    out.write_text(json.dumps({"runs": result}, indent=2, ensure_ascii=False) + "\n")
    print(f"{len(result)} kibi runs -> {out}")


if __name__ == "__main__":
    main()
