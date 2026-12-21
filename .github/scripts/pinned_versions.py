#!/usr/bin/env python3
"""Report pinned versions that have moved and that no Dependabot ecosystem watches.

Prints a Markdown list, one line per pin that is behind, and nothing at all
when every pin is current. pinned-versions.yml turns a non-empty report into
an issue.

    GH_TOKEN=... GITHUB_REPOSITORY=owner/repo python3 .github/scripts/pinned_versions.py

Optional environment:
    LATEST_RUNNER   what `ubuntu-latest` resolves to today, e.g. ubuntu-26.04
                    (pinned-versions.yml measures it on a runner)

Run from the repository root. Standard library only.
"""

from __future__ import annotations

import datetime as dt
import glob
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

TIMEOUT = 30
report: list[str] = []
problems: list[str] = []


def read(path: str) -> str:
    return Path(path).read_text(encoding="utf-8")


def line(text: str) -> None:
    report.append(f"- {text}")


# ---------------------------------------------------------------------------
# HTTP
# ---------------------------------------------------------------------------
# HTTPS and nothing else. urlopen's default opener also reads file://, ftp://
# and data: URLs, and one URL here comes from a server rather than from this
# script: the token realm a registry names in its 401 challenge. This opener
# has a handler for https:// alone, so any other scheme fails with "unknown
# url type", whether it is asked for directly or reached through a redirect.
_https_only = urllib.request.OpenerDirector()
for _handler in (
    urllib.request.HTTPSHandler(),
    urllib.request.HTTPRedirectHandler(),
    urllib.request.HTTPDefaultErrorHandler(),
    urllib.request.HTTPErrorProcessor(),
    urllib.request.UnknownHandler(),
):
    _https_only.add_handler(_handler)


def fetch(url: str, headers: dict[str, str] | None = None, method: str = "GET"):
    req = urllib.request.Request(url, headers=headers or {}, method=method)
    return _https_only.open(req, timeout=TIMEOUT)


def github(path: str):
    # Authenticated: the anonymous API allows 60 requests an hour per runner
    # IP, which is shared and frequently already exhausted.
    headers = {"Accept": "application/vnd.github+json"}
    if os.environ.get("GH_TOKEN"):
        headers["Authorization"] = f"Bearer {os.environ['GH_TOKEN']}"
    with fetch(f"https://api.github.com/{path}", headers) as resp:
        return json.load(resp)


def latest_release(repo: str, prefix: str = "v") -> str:
    tag = github(f"repos/{repo}/releases/latest")["tag_name"]
    return tag[len(prefix):] if tag.startswith(prefix) else tag


# ---------------------------------------------------------------------------
# Container registries, through the Docker Registry v2 API. Docker Hub, gcr.io
# and ghcr.io all hand out anonymous pull tokens for public images through the
# same challenge, so one client covers them.
# ---------------------------------------------------------------------------
_tokens: dict[str, str] = {}


def split_repo(repo: str) -> tuple[str, str]:
    first = repo.split("/", 1)[0]
    if "." in first or ":" in first:
        return first, repo.split("/", 1)[1]
    host = "registry-1.docker.io"
    return host, repo if "/" in repo else f"library/{repo}"


def registry(repo: str, path: str, accept: str = "application/json", method: str = "GET"):
    host, name = split_repo(repo)
    url = f"https://{host}/v2/{name}/{path}"
    headers = {"Accept": accept}
    if name in _tokens:
        headers["Authorization"] = f"Bearer {_tokens[name]}"
    try:
        return fetch(url, headers, method)
    except urllib.error.HTTPError as e:
        challenge = e.headers.get("WWW-Authenticate", "")
        if e.code != 401 or not challenge.lower().startswith("bearer"):
            raise
        params = dict(re.findall(r'(\w+)="([^"]*)"', challenge))
        query = {"service": params.get("service", ""), "scope": params.get("scope", f"repository:{name}:pull")}
        with fetch(f"{params['realm']}?{urllib.parse.urlencode(query)}") as resp:
            body = json.load(resp)
        _tokens[name] = body.get("token") or body.get("access_token")
        headers["Authorization"] = f"Bearer {_tokens[name]}"
        return fetch(url, headers, method)


MANIFESTS = ", ".join(
    [
        "application/vnd.oci.image.index.v1+json",
        "application/vnd.docker.distribution.manifest.list.v2+json",
        "application/vnd.oci.image.manifest.v1+json",
        "application/vnd.docker.distribution.manifest.v2+json",
    ]
)


def digest_of(repo: str, tag: str) -> str:
    with registry(repo, f"manifests/{tag}", accept=MANIFESTS, method="HEAD") as resp:
        return resp.headers["Docker-Content-Digest"]


def tags_of(repo: str) -> list[str]:
    tags: list[str] = []
    path = "tags/list?n=1000"
    while path:
        with registry(repo, path) as resp:
            tags += json.load(resp).get("tags") or []
            link = resp.headers.get("Link", "")
        m = re.search(r"<[^>]*/v2/[^>]*?/(tags/list\?[^>]+)>", link)
        path = m.group(1) if m else ""
    return tags


def numbers(tag: str) -> tuple[int, ...]:
    return tuple(int(n) for n in re.findall(r"\d+", tag))


def same_track(tag: str) -> re.Pattern:
    """`0.74.0` matches `0.77.0` but not `0.77.0-amd64`; `3.24` matches `3.25` but not `3.25.1`."""
    return re.compile("^" + re.sub(r"\d+", r"\\d+", re.escape(tag)) + "$")


# ---------------------------------------------------------------------------
# The checks
# ---------------------------------------------------------------------------
def mise() -> dict[str, str]:
    return dict(re.findall(r'^([a-z0-9_-]+)\s*=\s*"([^"]+)"', read(".mise.toml"), re.M))


def first(pattern: str, path: str) -> str | None:
    m = re.search(pattern, read(path), re.M)
    return m.group(1) if m else None


def check_tools() -> None:
    tools = mise()
    checks = [
        # (label, have, upstream repo, release tag prefix)
        ("OpenTofu (`.mise.toml`, `cloudbuild/infrastructure.yaml`)", tools.get("opentofu"), "opentofu/opentofu", "v"),
        ("Terragrunt (`.mise.toml`, `cloudbuild/infrastructure.yaml`)", tools.get("terragrunt"), "gruntwork-io/terragrunt", "v"),
        ("actionlint (`ACTIONLINT_VERSION`)", first(r"ACTIONLINT_VERSION: ([0-9.]+)", ".github/workflows/pr-checks.yml"), "rhysd/actionlint", "v"),
        ("pnpm (`packageManager`)", first(r'"packageManager": "pnpm@([0-9.]+)"', "frontend/package.json"), "pnpm/pnpm", "v"),
        ("tflint (`tflint_version`)", first(r"tflint_version: v([0-9.]+)", ".github/workflows/pr-checks.yml"), "terraform-linters/tflint", "v"),
        ("tflint-ruleset-google (`infrastructure/.tflint.hcl`)", first(r'version = "([0-9.]+)"', "infrastructure/.tflint.hcl"), "terraform-linters/tflint-ruleset-google", "v"),
        ("Maven (`maven-wrapper.properties` distributionUrl)", first(r"apache-maven/([0-9.]+)/", "backend/.mvn/wrapper/maven-wrapper.properties"), "apache/maven", "maven-"),
        ("Maven Wrapper (`wrapperVersion`)", first(r"^wrapperVersion=([0-9.]+)", "backend/.mvn/wrapper/maven-wrapper.properties"), "apache/maven-wrapper", "maven-wrapper-"),
    ]
    for label, have, repo, prefix in checks:
        if not have:
            problems.append(f"could not find the pinned version of {label}")
            continue
        try:
            want = latest_release(repo, prefix)
        except Exception as e:  # noqa: BLE001 — one unreachable upstream must not hide the rest
            problems.append(f"{repo}: {e}")
            continue
        if numbers(want) > numbers(have):
            line(f"{label}: {have} → **{want}** ([releases](https://github.com/{repo}/releases))")


def npm_latest(package: str) -> dict:
    # A scoped name is a single path segment to the registry: @scope%2Fname.
    with fetch(f"https://registry.npmjs.org/{package.replace('/', '%2F')}/latest") as resp:
        return json.load(resp)


def check_npm_aliases() -> None:
    """Dependabot's npm ecosystem skips a dependency declared as `npm:<package>@<range>`.

    TypeScript is installed that way twice. typescript-eslint cannot load
    TypeScript 7 yet, so `tsc` comes from `@typescript/native` (TypeScript 7)
    while `typescript`, the name typescript-eslint loads, is TypeScript 6.0's
    API through `@typescript/typescript6`.
    """
    manifest = json.loads(read("frontend/package.json"))
    aliases: dict[str, tuple[str, str]] = {}
    for section in ("dependencies", "devDependencies"):
        for name, spec in manifest.get(section, {}).items():
            m = re.fullmatch(r"npm:(@?[^@\s]+)@[~^]?(\d[0-9A-Za-z.+-]*)", spec)
            if m:
                aliases[name] = (m.group(1), m.group(2))
    for name, (package, have) in sorted(aliases.items()):
        try:
            want = npm_latest(package)["version"]
        except Exception as e:  # noqa: BLE001
            problems.append(f"npm {package}: {e}")
            continue
        if numbers(want) > numbers(have):
            line(
                f"`{name}` (`npm:{package}` in `frontend/package.json`): {have} → **{want}** "
                f"([versions](https://www.npmjs.com/package/{package}?activeTab=versions))"
            )
    if "@typescript/native" not in aliases:
        return
    # The two TypeScript entries are there only until typescript-eslint loads
    # TypeScript 7. Its peer range says when.
    try:
        latest = npm_latest("typescript-eslint")
    except Exception as e:  # noqa: BLE001
        problems.append(f"npm typescript-eslint: {e}")
        return
    accepts = latest.get("peerDependencies", {}).get("typescript", "")
    ceiling = re.search(r"<\s*(\d[\d.]*)", accepts)
    if not ceiling or numbers(ceiling.group(1)) > (7, 0, 0):
        line(
            f"typescript-eslint {latest['version']} accepts TypeScript `{accepts}`. Once that covers the release "
            "in `@typescript/native`, point `typescript` at that release and drop `@typescript/native`; "
            "Dependabot then watches TypeScript again."
        )


def check_images() -> None:
    """Images in Cloud Build, the workflows and the backend tests. The Dockerfiles' are Dependabot's."""
    dockerfile_repos = set()
    for path in ("frontend/Dockerfile", "frontend/Dockerfile.ci", "backend/Dockerfile", "backend/Dockerfile.ci"):
        dockerfile_repos |= set(re.findall(r"^FROM ([a-z0-9][a-z0-9._/-]*)[:@]", read(path), re.M))

    pins = set()
    tests = sorted(glob.glob("backend/*/src/test/java/**/*.java", recursive=True))
    for path in sorted(glob.glob("cloudbuild/*.yaml")) + sorted(glob.glob(".github/workflows/*.yml")) + tests:
        pins |= set(
            re.findall(
                r"(?<![\w./-])([a-z0-9][a-z0-9._/-]*[a-z0-9])(?::([A-Za-z0-9][A-Za-z0-9._-]*))?@(sha256:[0-9a-f]{64})",
                read(path),
            )
        )

    for repo, tag, digest in sorted(pins):
        if repo in dockerfile_repos:
            # Moved with the Dockerfile by Dependabot, then synced
            # into Cloud Build by dependabot-automation.yml.
            continue
        shown = f"{repo}:{tag}" if tag else repo
        try:
            # The same tag, re-pushed: a rebuilt base with the same version.
            now = digest_of(repo, tag or "latest")
            if now != digest:
                line(f"`{shown}`: the tag now points at `{now}`")
            # A newer tag on the same track.
            if tag:
                track = same_track(tag)
                newer = [t for t in tags_of(repo) if track.match(t) and numbers(t) > numbers(tag)]
                if repo == "redis":
                    # The tests run the release Memorystore runs, so only a patch
                    # of that release is news; check_pins.py holds the two together.
                    newer = [t for t in newer if numbers(t)[:2] == numbers(tag)[:2]]
                if newer:
                    best = max(newer, key=numbers)
                    line(f"`{shown}`: **{best}** is available")
        except Exception as e:  # noqa: BLE001
            problems.append(f"{shown}: {e}")


def check_runner() -> None:
    latest = os.environ.get("LATEST_RUNNER", "").strip()
    if not latest:
        return
    labels = set()
    for path in glob.glob(".github/workflows/*.yml"):
        for text in read(path).splitlines():
            m = re.match(r"^\s+runs-on:\s*(\S+)", text)
            if m and "floating on purpose" not in text:
                labels.add(m.group(1))
    for label in sorted(labels - {latest}):
        line(
            f"Runner image: the workflows pin `{label}`, and `ubuntu-latest` is now `{latest}`. "
            "Move them in a PR of their own, so whatever the new image changes is the only change under test."
        )


def check_google_provider() -> None:
    """A safety net for Dependabot's opentofu ecosystem rather than a second process.

    Reports only a release that has been out longer than the cooldown and a
    week of slack, so a release Dependabot is still waiting on is not noise.
    """
    locked = []
    for path in glob.glob("infrastructure/modules/*/.terraform.lock.hcl"):
        locked += re.findall(r'provider "registry\.opentofu\.org/hashicorp/google" \{\s*\n\s*version\s*=\s*"([0-9.]+)"', read(path))
    if not locked:
        return
    oldest = min(locked, key=numbers)
    cutoff = dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=14)
    try:
        releases = github("repos/hashicorp/terraform-provider-google/releases?per_page=30")
    except Exception as e:  # noqa: BLE001
        problems.append(f"hashicorp/terraform-provider-google: {e}")
        return
    settled = [
        r["tag_name"].lstrip("v")
        for r in releases
        if not r["prerelease"] and not r["draft"]
        and dt.datetime.fromisoformat(r["published_at"].replace("Z", "+00:00")) < cutoff
    ]
    if settled:
        best = max(settled, key=numbers)
        if numbers(best) > numbers(oldest):
            line(
                f"Google provider: the lock files hold **{oldest}** and {best} has been out for over two weeks. "
                "Dependabot's opentofu ecosystem should have proposed it; check its job log."
            )


def check_dependabot_runs() -> None:
    repo = os.environ.get("GITHUB_REPOSITORY")
    if not repo:
        return
    since = (dt.date.today() - dt.timedelta(days=8)).isoformat()
    try:
        runs = github(f"repos/{repo}/actions/runs?event=dynamic&created=%3E%3D{since}&per_page=100")["workflow_runs"]
    except Exception as e:  # noqa: BLE001
        problems.append(f"Dependabot runs: {e}")
        return
    for run in runs:
        if run.get("path", "").startswith("dynamic/dependabot/") and run.get("conclusion") == "failure":
            day = run["created_at"][:10]
            line(f"Dependabot update job failed on {day}: [{run['display_title']}]({run['html_url']}). Rerun it from the Dependabot tab, or read why.")


def main() -> int:
    for check in (check_tools, check_npm_aliases, check_images, check_runner, check_google_provider, check_dependabot_runs):
        check()
    if problems:
        report.append("")
        report.append("These could not be checked this week:")
        report.extend(f"- {p}" for p in problems)
    print("\n".join(report))
    return 0


if __name__ == "__main__":
    sys.exit(main())
