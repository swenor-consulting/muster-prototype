#!/usr/bin/env python3
"""Check the prototype's static pages. Standard library only.

It checks that every page parses with balanced tags, tells search engines to
stay away, carries the shared frame (and so the banner and the Feedback
button), has no duplicate id, opens only files and anchors that exist, opens
no outside address but Muster's own repositories and GitHub's documentation,
can be reached from the first page, and shows none of the words the design of
record rules out. It also checks that the guide opens every one of the 25
parts.
"""
from __future__ import annotations

import re
import sys
from html.parser import HTMLParser
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"
PARTS = range(1, 26)

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
# End tags HTML lets an author leave out; a mismatch closes them silently.
OPTIONAL_END = {"p", "li", "dt", "dd", "tr", "td", "th", "thead", "tbody", "tfoot", "option", "colgroup"}
# Text inside these is not one of the site's own sentences.
EXEMPT_TAGS = {"code", "pre", "kbd", "textarea", "script", "style", "title"}
EXEMPT_ATTRS = {"data-readme", "data-proto"}

# Words the design of record never shows on a page (docs/design-brief.md,
# "Words"). "Runner" stays where it is GitHub's own word.
GITHUB_WORDS = re.compile(r"self-hosted runners?|github-hosted runners?", re.I)
RULED_OUT = re.compile(
    r"\b("
    r"workers?|nodes?|clusters?|agents?|runner groups?|scale sets?|labels?|labell?ed|"
    r"links?|linked|linking|pool(?:'s|’s)? keys?|fingerprints?|enroll\w*|fenced|degraded|revisions?|"
    r"cordon\w*|drain\w*|capacity|utilization|p50|p90|concurrency|provision\w*|runners?"
    r")\b",
    re.I,
)


class Page(HTMLParser):
    def __init__(self, path: Path) -> None:
        super().__init__(convert_charrefs=True)
        self.path = path
        self.errors: list[str] = []
        self.stack: list[tuple[str, bool]] = []  # (tag, exempt from the word check)
        self.ids: dict[str, int] = {}
        self.refs: list[str] = []
        self.words: list[str] = []
        self.robots = self.lang = self.title = self.screen = False
        self.assets: set[str] = set()
        self.mains = 0

    def error_at(self, message: str) -> None:
        line, _ = self.getpos()
        self.errors.append(f"{self.path.name}:{line}: {message}")

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        a = {k: (v or "") for k, v in attrs}
        if tag == "html" and a.get("lang"):
            self.lang = True
        if tag == "meta" and a.get("name", "").lower() == "robots" and "noindex" in a.get("content", "").lower():
            self.robots = True
        if tag == "body" and a.get("data-screen"):
            self.screen = True
        if tag == "main":
            self.mains += 1
        if "id" in a:
            self.ids[a["id"]] = self.ids.get(a["id"], 0) + 1
            if self.ids[a["id"]] == 2:
                self.error_at(f'id "{a["id"]}" is used twice')
        for name in ("href", "src", "action", "data-go"):
            if a.get(name):
                self.refs.append(a[name])
                if name in ("href", "src") and a[name].startswith("assets/"):
                    self.assets.add(a[name])
        if tag == "img" and "alt" not in a:
            self.error_at("img without alt")
        if tag in VOID:
            return
        exempt = (self.stack[-1][1] if self.stack else False) or tag in EXEMPT_TAGS or bool(EXEMPT_ATTRS & a.keys())
        self.stack.append((tag, exempt))

    def handle_endtag(self, tag: str) -> None:
        if tag in VOID:
            return
        while self.stack and self.stack[-1][0] != tag and self.stack[-1][0] in OPTIONAL_END:
            self.stack.pop()
        if not self.stack or self.stack[-1][0] != tag:
            open_tag = self.stack[-1][0] if self.stack else "nothing"
            self.error_at(f"</{tag}> closes <{open_tag}>")
            return
        self.stack.pop()

    def handle_data(self, data: str) -> None:
        if self.stack and self.stack[-1][0] == "title" and data.strip():
            self.title = True
        if self.stack and self.stack[-1][1]:
            return
        for match in RULED_OUT.finditer(GITHUB_WORDS.sub(" ", data)):
            line, _ = self.getpos()
            self.words.append(f'{self.path.name}:{line}: shows "{match.group(0)}", a word the pages never show')

    def finish(self) -> None:
        self.close()
        left = [t for t, _ in self.stack if t not in OPTIONAL_END]
        if left:
            self.errors.append(f"{self.path.name}: never closed: {', '.join(left)}")
        for ok, message in (
            (self.lang, "html has no lang"),
            (self.title, "no title"),
            (self.robots, 'no <meta name="robots" content="noindex">'),
            (self.screen, "body has no data-screen (the Feedback button needs the screen's name)"),
            (self.mains == 1, "needs exactly one <main>"),
            ("assets/site.css" in self.assets, "does not load assets/site.css"),
            ("assets/app.js" in self.assets, "does not load assets/app.js (banner and Feedback button)"),
        ):
            if not ok:
                self.errors.append(f"{self.path.name}: {message}")


def main() -> int:
    errors: list[str] = []
    pages: dict[str, Page] = {}
    for path in sorted(SITE.glob("*.html")):
        page = Page(path)
        page.feed(path.read_text(encoding="utf-8"))
        page.finish()
        pages[path.name] = page
        errors += page.errors + page.words
    if not pages:
        errors.append("no pages under site/")

    script_refs: dict[str, list[str]] = {}
    for script in sorted((SITE / "assets").glob("*.js")):
        script_refs[script.name] = re.findall(r"""['"]([\w./-]+\.html(?:#[\w-]+)?)['"]""", script.read_text(encoding="utf-8"))

    graph: dict[str, set[str]] = {name: set() for name in pages}

    def resolve(source: str, ref: str, owner: str | None) -> None:
        if re.match(r"^https://(github\.com/swenor-consulting/|docs\.github\.com/)", ref):
            return
        if ref.startswith("https://"):
            # The sample organizations are made up and may be someone's real account.
            errors.append(f"{source}: {ref}: pages open only Muster's own repositories and GitHub's documentation")
            return
        if re.match(r"^[a-z][a-z0-9+.-]*:", ref, re.I) or ref.startswith("//"):
            errors.append(f"{source}: {ref}: outside addresses must use https")
            return
        target, _, fragment = ref.partition("#")
        target = target.split("?", 1)[0]
        name = target or (owner or "")
        file = SITE / name
        if not name or not file.is_file() or SITE not in file.resolve().parents:
            errors.append(f"{source}: {ref}: no such file")
            return
        if name in pages:
            if owner:
                graph[owner].add(name)
            if fragment and fragment not in pages[name].ids:
                errors.append(f"{source}: {ref}: no id \"{fragment}\" in {name}")

    for name, page in pages.items():
        for ref in page.refs:
            resolve(name, ref, name)
            used = ref.split("?", 1)[0].split("#", 1)[0]
            if used.endswith(".js") and used.startswith("assets/"):
                for target in script_refs.get(used[len("assets/"):], []):
                    resolve(f"assets/{used[len('assets/'):]}", target, name)

    seen, queue = set(), ["index.html"]
    while queue:
        name = queue.pop()
        if name in seen or name not in graph:
            continue
        seen.add(name)
        queue.extend(graph[name])
    for name in sorted(set(pages) - seen):
        errors.append(f"{name}: cannot be reached by clicking from index.html")

    guide = pages.get("guide.html")
    if guide is None:
        errors.append("guide.html is missing")
    else:
        for n in PARTS:
            if not any(ref.endswith(f"#part-{n}") for ref in guide.refs):
                errors.append(f"guide.html: opens no page for part {n}")

    robots = SITE / "robots.txt"
    if not robots.is_file() or "Disallow: /" not in robots.read_text(encoding="utf-8"):
        errors.append("site/robots.txt must disallow everything")

    errors = list(dict.fromkeys(errors))
    for line in errors:
        print(line)
    print(f"{len(pages)} pages, {sum(len(p.refs) for p in pages.values())} addresses checked, {len(errors)} problems")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
