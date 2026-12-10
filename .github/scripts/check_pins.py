#!/usr/bin/env python3
"""Check that every version pinned in more than one place is pinned identically.

The same image, tool or runner is named in several files: a Dockerfile and the
Cloud Build pipeline that builds without it, the three pipelines that share
step images, .mise.toml and the pipeline that installs the same OpenTofu.
Dependabot moves the copies it can read and never the others, so drift is the
default. This turns drift into a failed check instead of a failed deploy. The
Redis the backend tests start is held to the release Memorystore runs in the
same way.

    python3 .github/scripts/check_pins.py              # report, exit 1 on drift
    python3 .github/scripts/check_pins.py --fix-cloudbuild
        # rewrite cloudbuild/*.yaml image pins to match the Dockerfiles

Run from the repository root. Standard library only, so it runs anywhere
python3 does, with no install step in front of it.
"""

from __future__ import annotations

import argparse
import base64
import glob
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

DOCKERFILES = [
    "frontend/Dockerfile",
    "frontend/Dockerfile.ci",
    "backend/Dockerfile",
    "backend/Dockerfile.ci",
]
CLOUDBUILD = sorted(glob.glob("cloudbuild/*.yaml"))
WORKFLOWS = sorted(glob.glob(".github/workflows/*.yml"))
# Testcontainers pulls the image a test names, so these pin images too.
TESTS = sorted(glob.glob("backend/*/src/test/java/**/*.java", recursive=True))
REDIS_MODULE = "infrastructure/modules/redis/main.tf"

# repo[:tag]@sha256:digest. The tag is optional: a few Cloud Build builders
# publish only `latest` and are pinned by digest alone.
IMAGE_RE = re.compile(
    r"(?<![\w./-])"
    r"(?P<repo>[a-z0-9][a-z0-9._/-]*[a-z0-9])"
    r"(?::(?P<tag>[A-Za-z0-9][A-Za-z0-9._-]*))?"
    r"@sha256:(?P<digest>[0-9a-f]{64})"
)

errors: list[str] = []


def error(msg: str, path: str | None = None, line: int | None = None) -> None:
    where = ""
    if path:
        where = f" file={path}" + (f",line={line}" if line else "")
    errors.append(f"::error{where}::{msg}")


def read(path: str) -> str:
    return Path(path).read_text(encoding="utf-8")


def image_refs(paths: list[str]):
    """Yield (path, line number, match) for every digest-pinned image."""
    for path in paths:
        for n, text in enumerate(read(path).splitlines(), start=1):
            for m in IMAGE_RE.finditer(text):
                yield path, n, m


def ref(m: re.Match) -> str:
    tag = f":{m['tag']}" if m["tag"] else ""
    return f"{m['repo']}{tag}@sha256:{m['digest']}"


# ---------------------------------------------------------------------------
# 1. An image pinned in more than one place is pinned to the same tag and digest.
# ---------------------------------------------------------------------------
def check_images() -> None:
    seen: dict[str, dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))
    for path, n, m in image_refs(DOCKERFILES + CLOUDBUILD + WORKFLOWS + TESTS):
        seen[m["repo"]][ref(m)].append(f"{path}:{n}")
    for repo, pins in sorted(seen.items()):
        if len(pins) > 1:
            listing = "; ".join(f"{r} at {', '.join(locs)}" for r, locs in sorted(pins.items()))
            error(f"{repo} is pinned differently in different places: {listing}")


# ---------------------------------------------------------------------------
# 2. Every Cloud Build step image resolves to a digest.
# ---------------------------------------------------------------------------
def check_cloudbuild_digests() -> None:
    for path in CLOUDBUILD:
        text = read(path)
        subs = dict(re.findall(r"^  (_[A-Z0-9_]+): '([^']*)'$", text, re.M))
        # `_IMAGE` alone is the name of the image a pipeline pushes, not one it
        # runs, and a trigger passes it in; only `_<SOMETHING>_IMAGE` is a pin.
        for key, value in subs.items():
            if key.endswith("_IMAGE") and key != "_IMAGE" and "@sha256:" not in value:
                error(f"{key} is not pinned by digest: {value!r}", path)
        for n, line in enumerate(text.splitlines(), start=1):
            m = re.match(r"^  - name: '?([^'\s]+)'?\s*$", line)
            if not m:
                continue
            name = m.group(1)
            sub = re.fullmatch(r"\$\{(_[A-Z0-9_]+)\}", name)
            if sub:
                if sub.group(1) not in subs:
                    error(f"step image {name} names an undeclared substitution", path, n)
                elif "@sha256:" not in subs[sub.group(1)]:
                    error(f"step image {name} is not pinned by digest", path, n)
            elif "@sha256:" not in name:
                error(f"step image {name} is not pinned by digest", path, n)


# ---------------------------------------------------------------------------
# 3. OpenTofu and Terragrunt: .mise.toml is the one source, and the deploy
#    pipeline, which cannot read it, must say the same.
# ---------------------------------------------------------------------------
def mise_tools() -> dict[str, str]:
    return dict(re.findall(r'^([a-z0-9_-]+)\s*=\s*"([^"]+)"', read(".mise.toml"), re.M))


def check_toolchain() -> None:
    tools = mise_tools()
    pipeline = read("cloudbuild/infrastructure.yaml")
    for tool, key in (("opentofu", "_TOFU_VERSION"), ("terragrunt", "_TERRAGRUNT_VERSION")):
        m = re.search(rf"^  {key}: '([^']+)'$", pipeline, re.M)
        have = m.group(1) if m else None
        if tool not in tools:
            error(f".mise.toml does not pin {tool}", ".mise.toml")
        elif have != tools[tool]:
            error(
                f"cloudbuild/infrastructure.yaml {key} is {have}, .mise.toml pins {tool} {tools[tool]}",
                "cloudbuild/infrastructure.yaml",
            )


# ---------------------------------------------------------------------------
# 4. Node: the major in frontend/.nvmrc is the major of every node image.
# ---------------------------------------------------------------------------
def check_node() -> None:
    major = read("frontend/.nvmrc").strip().lstrip("v").split(".")[0]
    for path, n, m in image_refs(DOCKERFILES + CLOUDBUILD):
        if m["repo"] == "node" and (m["tag"] or "").split(".")[0] != major:
            error(f"node image {m['tag']} is not Node {major}, which frontend/.nvmrc names", path, n)


# ---------------------------------------------------------------------------
# 5. Runners: one image for every job, except a job that says it floats.
# ---------------------------------------------------------------------------
def check_runners() -> None:
    labels: dict[str, list[str]] = defaultdict(list)
    for path in WORKFLOWS:
        for n, line in enumerate(read(path).splitlines(), start=1):
            m = re.match(r"^\s+runs-on:\s*(\S+)", line)
            if m and "floating on purpose" not in line:
                labels[m.group(1)].append(f"{path}:{n}")
    if len(labels) > 1:
        listing = "; ".join(f"{label} at {', '.join(locs)}" for label, locs in sorted(labels.items()))
        error(f"jobs run on different runner images: {listing}")
    for label, locs in labels.items():
        if label.endswith("-latest"):
            error(f"{label} moves when GitHub moves it; pin a version", *locs[0].rsplit(":", 1))


# ---------------------------------------------------------------------------
# 6. pnpm: package.json's packageManager, the lockfile's record of that
#    release, and the version and sha512 frontend/Dockerfile and
#    cloudbuild/frontend.yaml each download.
# ---------------------------------------------------------------------------
def check_pnpm() -> None:
    manager = json.loads(read("frontend/package.json"))["packageManager"]
    version = re.fullmatch(r"pnpm@(\d+\.\d+\.\d+)", manager)
    if not version:
        error(f"frontend/package.json packageManager is {manager!r}, not pnpm@<version>", "frontend/package.json")
        return
    version = version.group(1)

    lock = read("frontend/pnpm-lock.yaml")

    def locked(pkg: str | None) -> str | None:
        # pkg None is the `pnpm` package; otherwise an @pnpm/exe build.
        name = "pnpm" if pkg is None else f"'@pnpm/exe.{pkg}"
        quote = "" if pkg is None else "'"
        m = re.search(
            rf"^  {re.escape(name)}@{re.escape(version)}{quote}:\n\s+resolution: \{{integrity: sha512-([A-Za-z0-9+/=]+)\}}",
            lock,
            re.M,
        )
        if not m:
            error(f"pnpm-lock.yaml records no {name.strip(quote)}@{version}", "frontend/pnpm-lock.yaml")
            return None
        return base64.b64decode(m.group(1)).hex()

    docker = read("frontend/Dockerfile")
    m = re.search(r"^ARG PNPM_VERSION=(\S+)$", docker, re.M)
    if not m or m.group(1) != version:
        error(f"frontend/Dockerfile PNPM_VERSION is {m and m.group(1)}, package.json says {version}", "frontend/Dockerfile")
    for pkg in ("linux-x64-musl", "linux-arm64-musl"):
        m = re.search(rf"pkg={pkg}; \\\n\s+sum=([0-9a-f]+)", docker)
        if not m or m.group(1) != locked(pkg):
            error(f"frontend/Dockerfile's {pkg} sha512 does not match pnpm-lock.yaml", "frontend/Dockerfile")

    cloudbuild = read("cloudbuild/frontend.yaml")

    def pin(key: str) -> str | None:
        m = re.search(rf"^  {key}: '([^']+)'$", cloudbuild, re.M)
        return m.group(1) if m else None

    if pin("_PNPM_VERSION") != version:
        error(f"_PNPM_VERSION is {pin('_PNPM_VERSION')}, package.json says {version}", "cloudbuild/frontend.yaml")
    if pin("_PNPM_PKG_SHA512") != locked(None):
        error("_PNPM_PKG_SHA512 does not match pnpm-lock.yaml's pnpm", "cloudbuild/frontend.yaml")
    if pin("_PNPM_EXE_SHA512") != locked("linux-x64-musl"):
        error("_PNPM_EXE_SHA512 does not match pnpm-lock.yaml's linux-x64-musl", "cloudbuild/frontend.yaml")


# ---------------------------------------------------------------------------
# 7. Redis: the backend tests run the release Memorystore runs, by digest.
#    Nothing else ties a Testcontainers image to production, and `redis:7-alpine`
#    meant Redis 7.4 against a 7.2 instance.
# ---------------------------------------------------------------------------
def check_redis() -> None:
    m = re.search(r'^\s*redis_version\s*=\s*"REDIS_(\d+)_(\d+)"', read(REDIS_MODULE), re.M)
    if not m:
        error('no redis_version = "REDIS_<major>_<minor>" to hold the tests to', REDIS_MODULE)
        return
    release = f"{m[1]}.{m[2]}"
    found = False
    for path in TESTS:
        for n, text in enumerate(read(path).splitlines(), start=1):
            for image in re.findall(r'"(redis(?:[:@][^"]*)?)"', text):
                found = True
                pinned = IMAGE_RE.fullmatch(image)
                if not pinned or not pinned["tag"]:
                    error(f"Redis image {image} is not pinned by tag and digest", path, n)
                elif not pinned["tag"].startswith(f"{release}."):
                    error(f"Redis image {image} is not Redis {release}, which {REDIS_MODULE} runs", path, n)
    if not found:
        # A check that finds nothing to check would pass forever.
        error("no Redis image in the backend tests; if they no longer start one, remove check_redis")


# ---------------------------------------------------------------------------
# --fix-cloudbuild: the Dockerfiles are what Dependabot moves, so they win.
# ---------------------------------------------------------------------------
def fix_cloudbuild() -> list[str]:
    source: dict[str, set[str]] = defaultdict(set)
    for _, _, m in image_refs(DOCKERFILES):
        source[m["repo"]].add(ref(m))
    conflicted = {repo for repo, refs in source.items() if len(refs) > 1}
    for repo in sorted(conflicted):
        error(f"the Dockerfiles disagree about {repo}, so there is nothing to sync to: {sorted(source[repo])}")

    changed = []
    for path in CLOUDBUILD:
        text = read(path)

        def swap(m: re.Match) -> str:
            refs = source.get(m["repo"])
            if not refs or m["repo"] in conflicted:
                return m.group(0)
            return next(iter(refs))

        new = IMAGE_RE.sub(swap, text)
        if new != text:
            Path(path).write_text(new, encoding="utf-8")
            changed.append(path)
    return changed


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--fix-cloudbuild", action="store_true", help="rewrite cloudbuild/*.yaml pins to match the Dockerfiles")
    args = parser.parse_args()

    if args.fix_cloudbuild:
        for path in fix_cloudbuild():
            print(path)
    else:
        check_images()
        check_cloudbuild_digests()
        check_toolchain()
        check_node()
        check_runners()
        check_pnpm()
        check_redis()
        if not errors:
            print("Every pin agrees.")

    for e in errors:
        print(e)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
