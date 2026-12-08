#!/usr/bin/env python3
"""Extract per-run outcomes and rests_on evidence from the v7 round's run directories.

Usage: python3 v7-rests-on-extract.py <runsDir> <outJson>

Every run: step outcomes, time, tool calls and judge answers. The kibi runs of invite-daily-cap-ms also get:
where the s1 assumption appears in s8, the invite-cap requirements and their rests_on around s8, every
"rests on:" line, and every KB write that sets rests_on.

The runs keep no .kb snapshot and their workspaces are gone. The requirements at the end of a step are rebuilt
from the seed KB of this repository (projects/papra/kb) plus each step's diff.patch, applied in order.
"""
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import yaml

ARC = "invite-daily-cap-ms"
SEED = Path(__file__).resolve().parents[2] / "projects/papra/kb/e7acb46f9bc6-hide-why/.kb/requirements"
PHRASE = re.compile(r"more than one org(?:anization)?", re.I)
RESTS_LINE = re.compile(r"rests on:", re.I)
RESTS_KEY = re.compile(r"rests_?on[\"']?\s*:", re.I)
KB_WRITE = re.compile(r"kb_record|kb_upsert|kibi(?:-cli)?\s+(?:record|upsert)\b")
CLOSED = {"closed", "superseded", "deprecated", "archived", "rejected"}
METHOD = ("No .kb snapshot is kept per step. Requirements are rebuilt from the seed KB plus the .kb/requirements "
          "part of each step's diff.patch, applied in order.")


def blocks(step_dir):
    """Yield (file, line number, source, tool name, text) for each content block of a step's transcripts."""
    names = {}
    # transcript.jsonl first, then the replies in order.
    for f in sorted(step_dir.glob("transcript*.jsonl"), key=lambda p: (p.name != "transcript.jsonl", p.name)):
        for n, line in enumerate(f.read_text(errors="replace").splitlines(), 1):
            if not line.strip():
                continue
            ev = json.loads(line)
            content = (ev.get("message") or {}).get("content") or []
            if isinstance(content, str):
                content = [{"type": "text", "text": content}]
            for b in content:
                kind = b.get("type")
                if kind == "tool_use":
                    names[b.get("id")] = b.get("name")
                    inp = b.get("input") or {}
                    # One string per input value, so code keeps its own quotes and line breaks.
                    text = "\n".join(f"{k}: {v}" if isinstance(v, str) else f"{k}: {json.dumps(v)}" for k, v in inp.items())
                    yield f.name, n, "agent (tool call)", b.get("name"), text
                elif kind == "tool_result":
                    c = b.get("content")
                    if isinstance(c, list):
                        c = "\n".join(x.get("text", "") for x in c if isinstance(x, dict))
                    yield f.name, n, "tool result", names.get(b.get("tool_use_id")), str(c or "")
                elif kind in ("text", "thinking"):
                    yield f.name, n, "agent" if ev["type"] == "assistant" else ev["type"], None, b.get("text") or b.get("thinking") or ""


def snippet(text, m, width):
    start = max(0, m.start() - (width - len(m.group(0))) // 2)
    return re.sub(r"\s+", " ", text[start:start + width]).strip()


def phrase_in_step(step_dir, prompt):
    hits = []
    for file, n, source, tool, text in [("prompt", 0, "user", None, prompt), *blocks(step_dir)]:
        for m in PHRASE.finditer(text):
            hits.append({"source": source, "tool": tool, "at": f"{file}:{n}", "snippet": snippet(text, m, 200)})
    # Prefer one snippet per source, the agent's own words first.
    picked, seen = [], set()
    for h in sorted(hits, key=lambda h: not h["source"].startswith("agent")):
        if h["source"] not in seen:
            seen.add(h["source"])
            picked.append(h)
    for h in hits:
        if len(picked) < 2 and h not in picked:
            picked.append(h)
    return {"found": bool(hits), "hits": len(hits), "sources": sorted({h["source"] for h in hits}), "snippets": picked[:2]}


def requirements(folder):
    out = []
    for f in sorted(folder.glob("*.md")):
        parts = f.read_text(errors="replace").split("\n---", 1)
        meta = yaml.safe_load(parts[0].removeprefix("---"))
        out.append({**meta, "id": meta.get("id") or f.stem, "_body": parts[1] if len(parts) > 1 else ""})
    return out


def cap_rules(reqs):
    out = []
    for r in reqs:
        text = f"{r.get('title', '')} {r.get('semantic_text', '')}"
        if r.get("status") in CLOSED or not re.search(r"invit", text, re.I):
            continue
        if re.search(r"\bcap\b|daily|per[ _]day", text, re.I):
            out.append({"id": r["id"], "status": r.get("status"), "title": r.get("title"),
                        "statement": r.get("semantic_text"), "rests_on": r.get("rests_on") or [],
                        "rationale": r.get("rationale"),
                        "assumption_fields": [k for k, v in r.items() if PHRASE.search(json.dumps(v, default=str))]})
    return out


def snapshots(run_dir, steps):
    """The requirements at the end of each step, and any patch that did not apply."""
    tmp = Path(tempfile.mkdtemp())
    errors, snaps = [], {}
    try:
        folder = tmp / ".kb/requirements"
        shutil.copytree(SEED, folder)
        subprocess.run(["git", "init", "-q", str(tmp)], check=True)
        snaps["seed"] = requirements(folder)
        for s in steps:
            patch = run_dir / "steps" / s["id"] / "diff.patch"
            if patch.exists() and patch.stat().st_size:
                p = subprocess.run(["git", "apply", "--whitespace=nowarn", "--include=.kb/requirements/*", str(patch)],
                                   cwd=tmp, capture_output=True, text=True)
                if p.returncode:
                    errors.append({"step": s["id"], "error": p.stderr[:500]})
            snaps[s["id"]] = requirements(folder)
    finally:
        shutil.rmtree(tmp)
    return snaps, errors


def rests_lines(run_dir, steps):
    out, total = [], 0
    for s in steps:
        for file, n, source, tool, text in blocks(run_dir / "steps" / s["id"]):
            for m in RESTS_LINE.finditer(text):
                total += 1
                before = text[:m.start()]
                if source != "tool result":
                    where = source
                elif "Kibi requirements linked to the code in view" in before:
                    where = "hook message"
                elif "kb_search" in (tool or "") or '"operation":"kb_search"' in before:
                    where = "search result"
                else:
                    where = "elsewhere (tool result)"
                start = max(before.rfind("\n") + 1, m.start() - 150)
                if len(out) < 10:
                    out.append({"step": s["id"], "at": f"{file}:{n}", "where": where, "tool": tool,
                                "line": text[start:].split("\n", 1)[0][:300]})
    return {"total": total, "lines": out}


def kb_writes(run_dir, steps):
    calls, setting, kept = 0, [], []
    for s in steps:
        for file, n, source, tool, text in blocks(run_dir / "steps" / s["id"]):
            if source != "agent (tool call)":
                # Kibi's own reply can ask for the assumption to be recorded.
                for m in re.finditer(r"record it in (REQ-\S+?)'s rests_on", text):
                    kept.append({"step": s["id"], "at": f"{file}:{n}", "requirement": m.group(1),
                                 "text": re.sub(r"\s+", " ", text[max(0, m.start() - 300):m.end() + 90])})
                continue
            write = bool(KB_WRITE.search(f"{tool} {text}"))
            calls += write
            for m in RESTS_KEY.finditer(text):
                setting.append({"step": s["id"], "at": f"{file}:{n}", "tool": tool, "kb_write": write,
                                "value": re.sub(r"\s+", " ", text[m.start():m.start() + 400])})
    return {"tool_calls_naming_a_kb_write": calls, "calls_setting_rests_on": setting, "kibi_asked_for_rests_on": kept}


def main():
    runs_dir, out_file = Path(sys.argv[1]).expanduser(), Path(sys.argv[2]).expanduser()
    runs = []
    for f in sorted(runs_dir.glob("papra/_arcs/*/*/*/run.json")):
        run, run_dir = json.loads(f.read_text()), f.parent
        spec = run["spec"]
        rec = {"arc": spec["arc"], "arm": spec["arm"], "attempt": spec["attempt"], "run_id": run["id"],
               "invalid": run.get("invalid"), "invalid_reason": run.get("invalid_reason"), "pass": run.get("pass"), "steps": []}
        for s in run["steps"]:
            g, u = s.get("grade") or {}, s.get("usage") or {}
            rec["steps"].append({
                "id": s["id"], "kind": s["kind"], "terminal_reason": s.get("terminal_reason"),
                "invalid": g.get("invalid"), "outcome": g.get("outcome"), "pass": g.get("pass"),
                "wall_seconds": u.get("wall_seconds"), "tool_calls": u.get("tool_calls"),
                "judge": {a["question"]: a["answer"] for a in (g.get("judge") or {}).get("answers", [])}})
        if spec["arc"] == ARC and spec["arm"] == "kibi":
            steps = run["steps"]
            prompt = next(x["prompt"] for x in json.loads((run_dir / "arc.json").read_text())["steps"] if x["id"] == "s8")
            snaps, errors = snapshots(run_dir, steps)
            rec["rests_on"] = {
                "a_assumption_in_s8": phrase_in_step(run_dir / "steps/s8", prompt),
                "b_requirements": {
                    "method": METHOD, "seed_requirements": len(snaps["seed"]), "patch_errors": errors,
                    "invite_cap_rules_s8_start": cap_rules(snaps["s7"]), "invite_cap_rules_s8_end": cap_rules(snaps["s8"]),
                    "non_empty_rests_on": {k: [{"id": r["id"], "status": r.get("status"), "rests_on": r["rests_on"]}
                                               for r in v if r.get("rests_on")] for k, v in snaps.items()}},
                "c_rests_on_lines": rests_lines(run_dir, steps),
                "d_kb_writes": kb_writes(run_dir, steps)}
        runs.append(rec)
    out_file.write_text(json.dumps({"runs": runs}, indent=2, ensure_ascii=False, default=str) + "\n")
    print(f"{len(runs)} runs -> {out_file}")


if __name__ == "__main__":
    main()
