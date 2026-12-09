#!/usr/bin/env python3
"""Summarise the JSON plans Terragrunt wrote for one environment.

    python3 .github/scripts/plan_summary.py <env> <json-out-dir> > summary.md

What a reviewer needs from a plan is which resources change and how: what is
created, updated, destroyed or replaced, and for an update, which attributes.
This prints exactly that and never a value. The repository is public, so its
PR comments, job logs and artifacts are too, and a rendered plan carries
resolved inputs: project numbers, service-account emails, network ranges, and
anything a provider forgot to mark sensitive. Anyone with access to the state
can see the values with `terragrunt plan` locally.

Exits 1 if the directory holds no plans, so a plan step that silently wrote
nothing cannot pass as "no changes".
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

MAX_ROWS = 150

VERB = {
    ("create",): "create",
    ("update",): "update",
    ("delete",): "**destroy**",
    ("delete", "create"): "**replace**",
    ("create", "delete"): "**replace** (create first)",
}


def changed_attributes(change: dict) -> list[str]:
    before = change.get("before") or {}
    after = change.get("after") or {}
    unknown = change.get("after_unknown") or {}
    keys = set(before) | set(after) | set(unknown)
    return sorted(k for k in keys if before.get(k) != after.get(k) or unknown.get(k) is True)


def main() -> int:
    env, root = sys.argv[1], Path(sys.argv[2])
    plans = sorted(root.rglob("*.json")) if root.is_dir() else []
    if not plans:
        print(f"### `{env}`\n\nThe plan wrote no JSON plans to summarise. See the job log.")
        return 1

    rows: list[tuple[str, str, str, str]] = []
    counts = {"create": 0, "update": 0, "destroy": 0, "replace": 0}
    for path in plans:
        unit = str(path.parent.relative_to(root)) or path.stem
        plan = json.loads(path.read_text(encoding="utf-8"))
        for rc in plan.get("resource_changes", []):
            actions = tuple(rc["change"]["actions"])
            if actions in (("no-op",), ("read",)):
                continue
            verb = VERB.get(actions, "/".join(actions))
            key = "replace" if "replace" in verb else "destroy" if "destroy" in verb else verb
            counts[key] = counts.get(key, 0) + 1
            detail = ""
            if actions == ("update",):
                detail = ", ".join(f"`{a}`" for a in changed_attributes(rc["change"]))
            elif "replace_paths" in rc["change"] and rc["change"]["replace_paths"]:
                forced = sorted({str(p[0]) for p in rc["change"]["replace_paths"] if p})
                detail = "forced by " + ", ".join(f"`{a}`" for a in forced)
            rows.append((unit, verb, rc["address"], detail))

    total = sum(counts.values())
    head = (
        f"{counts['create']} to create, {counts['update']} to update, "
        f"{counts['replace']} to replace, {counts['destroy']} to destroy"
    )
    print(f"### `{env}`: {head if total else 'no changes'}\n")
    if not total:
        return 0
    if counts["replace"] or counts["destroy"]:
        print("> [!WARNING]\n> This plan destroys or replaces resources. Call each one out in the PR description.\n")
    print("| Unit | Action | Resource | Attributes |\n|---|---|---|---|")
    for unit, verb, address, detail in rows[:MAX_ROWS]:
        print(f"| `{unit}` | {verb} | `{address}` | {detail} |")
    if len(rows) > MAX_ROWS:
        print(f"\n…and {len(rows) - MAX_ROWS} more.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
