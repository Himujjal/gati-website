#!/usr/bin/env python3
"""Check every internal link and asset reference in the built site.

Walks dist/, parses each HTML file, and resolves every root-relative href/src
against the files actually produced. Catches broken docs cross-links, missing
stylesheets/scripts and typos in nav items before they reach the host.

Usage: python3 scripts/check-links.py [--external]
Exit code 1 if any internal reference does not resolve.
"""
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

DIST = Path(__file__).resolve().parent.parent / "dist"

# Paths that are legitimately not files in dist (handled by the host or
# generated at request time by the CDN, not by the build).
ALLOW_MISSING = {
    "/.well-known/",
}


class Refs(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.refs = []

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if name in {"href", "src"} and value:
                self.refs.append((tag, name, value))


def resolves(path: str) -> bool:
    """Map a site path to a file in dist/."""
    path = unquote(path)
    if any(path.startswith(prefix) for prefix in ALLOW_MISSING):
        return True

    if path == "/":
        return (DIST / "index.html").exists()

    # Static file (has an extension): must exist verbatim.
    candidate = DIST / path.lstrip("/")
    if candidate.suffix:
        return candidate.exists()

    # Directory route: /docs/mcp/ -> dist/docs/mcp/index.html
    return (candidate / "index.html").exists()


def main() -> int:
    if not DIST.exists():
        print("error: dist/ not found — run `bun run build` first", file=sys.stderr)
        return 2

    pages = sorted(DIST.rglob("*.html"))
    broken = {}
    checked = 0

    for page in pages:
        parser = Refs()
        parser.feed(page.read_text(encoding="utf-8", errors="replace"))
        for tag, attr, value in parser.refs:
            if value.startswith(("http://", "https://", "mailto:", "tel:", "#", "data:")):
                continue
            if not value.startswith("/"):
                # Relative references are not used anywhere in this site; flag
                # them so they don't silently resolve differently on the host.
                broken.setdefault(str(page.relative_to(DIST)), []).append(
                    f"<{tag} {attr}={value!r}> is relative; use a root-relative path"
                )
                continue
            checked += 1
            path = urlsplit(value).path
            if not resolves(path):
                broken.setdefault(str(page.relative_to(DIST)), []).append(
                    f"<{tag} {attr}={value!r}> does not resolve"
                )

    for page, problems in broken.items():
        print(f"\n{page}")
        for problem in problems:
            print(f"  - {problem}")

    print(f"\n{len(pages)} page(s), {checked} internal reference(s) checked")
    if broken:
        print(f"{sum(len(v) for v in broken.values())} problem(s)")
        return 1
    print("All internal references resolve.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
