#!/usr/bin/env python3
"""Check the prototype's static pages. Standard library only.

It checks that every page parses with balanced tags, tells search engines to
stay away, carries the shared frame (and so the banner and the Feedback
button), has no duplicate id, opens only files and anchors that exist, opens
no outside address but Muster's own repositories and GitHub's documentation,
can be reached from the first page, and shows none of the words the design of
record rules out. It also checks that the guide opens every one of the 25
parts, that a screen uses what is kept between screens only when it says so
(README, "A click-through, not a simulation"), and that nothing counts down.
"""
from __future__ import annotations

import re
import sys
from html.parser import HTMLParser
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent / "site"
PARTS = range(1, 26)

# What assets/app.js keeps between screens, by the flow that needs it. A screen
# names its flow in <body data-keeps="...">; every other name is a page's own.
# app.js itself is not checked here: it gives a kept name only to a screen that
# names the flow, and its own frame reads state through that same gate.
KEPT = {
    "machines": re.compile(r"^(?:elm|elmStop|(?:rm|rmHow|removing|removed|paused|resume)\.[\w-]*)$"),
    "first": re.compile(r"^(?:first|firstTry)$"),
}
# The one screen that moves by itself: the Live view's fixed loop.
MOVING = {"live.js"}

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
# End tags HTML lets an author leave out; a mismatch closes them silently.
OPTIONAL_END = {"p", "li", "dt", "dd", "tr", "td", "th", "thead", "tbody", "tfoot", "option", "colgroup"}
# Text inside these is not one of the site's own sentences.
EXEMPT_TAGS = {"code", "pre", "kbd", "textarea", "script", "style", "title"}
EXEMPT_ATTRS = {"data-readme", "data-proto"}
# Copy is offered only for what is made up: the sample command and codes, and
# the lines for a workflow file. A real Muster command gets no Copy button.
MADE_UP = re.compile(r"SAMPLEONLY|muster\.example|^runs-on: ")
# A real command is shown only where it is marked real: in a README quote
# (data-readme), in a command row marked data-real, or named in a sentence in
# <code data-real>. A quote and a row say so in a note of their own.
REAL = re.compile(r"\bsudo \S|\bmuster (?:link|unlink|add|install|uninstall|withdraw|leave)\b")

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
        self.stack: list[tuple[str, bool, bool]] = []  # (tag, exempt from the word check, in a quote marked real)
        self.ids: dict[str, int] = {}
        self.refs: list[str] = []
        self.words: list[str] = []
        self.robots = self.lang = self.title = self.screen = False
        self.keeps = ""
        self.names: list[tuple[int, str]] = []  # (line, state name used in an attribute)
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
        if tag == "body":
            self.keeps = a.get("data-keeps", "")
            if self.keeps and self.keeps not in KEPT:
                self.error_at(f'data-keeps="{self.keeps}" names no flow that keeps state')
        if "data-countdown" in a:
            self.error_at("data-countdown: time limits are stated in words, nothing counts down")
        line, _ = self.getpos()
        for name in condition_names(a.get("data-show-if", "")) + condition_names(a.get("data-hide-if", "")):
            self.names.append((line, name))
        for part in a.get("data-set", "").split(";"):
            if "=" in part:
                self.names.append((line, part.split("=", 1)[0].strip()))
        if a.get("data-text"):
            self.names.append((line, a["data-text"]))
        if tag == "main":
            self.mains += 1
        if "id" in a:
            self.ids[a["id"]] = self.ids.get(a["id"], 0) + 1
            if self.ids[a["id"]] == 2:
                self.error_at(f'id "{a["id"]}" is used twice')
        for name in ("href", "src", "action"):
            if a.get(name):
                self.refs.append(a[name])
                if name in ("href", "src") and a[name].startswith("assets/"):
                    self.assets.add(a[name])
        if tag == "img" and "alt" not in a:
            self.error_at("img without alt")
        if tag in VOID:
            return
        above = self.stack[-1] if self.stack else ("", False, False)
        exempt = above[1] or tag in EXEMPT_TAGS or bool(EXEMPT_ATTRS & a.keys())
        self.stack.append((tag, exempt, above[2] or "data-readme" in a or "data-real" in a))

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
        if self.stack and self.stack[-1][0] in ("code", "pre") and not self.stack[-1][2] and REAL.search(data):
            self.error_at("a real command that is not marked real (data-readme or data-real)")
        if self.stack and self.stack[-1][1]:
            return
        for match in RULED_OUT.finditer(GITHUB_WORDS.sub(" ", data)):
            line, _ = self.getpos()
            self.words.append(f'{self.path.name}:{line}: shows "{match.group(0)}", a word the pages never show')

    def finish(self) -> None:
        self.close()
        left = [t for t, *_ in self.stack if t not in OPTIONAL_END]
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


def condition_names(expr: str) -> list[str]:
    """The state names in a data-show-if or data-hide-if value."""
    found = (re.match(r"!?\s*([\w.-]+)", cond.strip()) for alt in expr.split("|") for cond in alt.split(","))
    return [m.group(1) for m in found if m]


def not_kept_here(name: str, keeps: str) -> bool:
    """True when the name is kept between screens by a flow this screen does not name."""
    return any(pattern.match(name) for flow, pattern in KEPT.items() if flow != keeps)


def main() -> int:
    errors: list[str] = []
    pages: dict[str, Page] = {}
    for path in sorted(SITE.glob("*.html")):
        page = Page(path)
        html = path.read_text(encoding="utf-8")
        page.feed(html)
        page.finish()
        pages[path.name] = page
        errors += page.errors + page.words
        for copied in sorted(set(re.findall(r'data-copy="#([\w-]+)"', html))):
            source = re.search(rf'id="{copied}"[^>]*>([^<]*)<', html)
            if not source or not MADE_UP.search(source.group(1).strip()):
                errors.append(f"{path.name}: Copy on #{copied}: Copy is only for the made-up command, the codes "
                              "and the lines for a workflow file")
        for marked, noted in (
            (r'class="readme-tag"', r'class="readme-tag">[^<]*</span><span class="real-note"'),
            (r'class="codeline" data-real', r'class="codeline" data-real><code>[^<]*</code></div><p class="real-note"'),
        ):
            if len(re.findall(marked, html)) != len(re.findall(noted, html)):
                errors.append(f"{path.name}: a README quote or a real command row lacks its note that it is real")
    if not pages:
        errors.append("no pages under site/")

    script_refs: dict[str, list[str]] = {}
    script_names: dict[str, list[str]] = {}
    for script in sorted((SITE / "assets").glob("*.js")):
        text = script.read_text(encoding="utf-8")
        script_refs[script.name] = re.findall(r"""['"]([\w./-]+\.html(?:#[\w-]+)?)['"]""", text)
        script_names[script.name] = re.findall(r"""Proto\.(?:get|set)\(\s*['"]([\w.-]+)['"]""", text)
        script_names[script.name] += [n for expr in re.findall(r"""Proto\.holds\(\s*['"]([^'"]+)['"]""", text)
                                      for n in condition_names(expr)]
        if "Proto.machineGone(" in text:
            script_names[script.name].append("removed.")
        if script.name not in MOVING and re.search(r"\bsetInterval\(|data-countdown", text):
            errors.append(f"assets/{script.name}: nothing counts down or moves by itself outside the Live view")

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
        outside = "is kept between screens, and this screen's data-keeps does not name its flow"
        for line, state_name in page.names:
            if not_kept_here(state_name, page.keeps):
                errors.append(f"{name}:{line}: {state_name} {outside}")
        for ref in page.refs:
            resolve(name, ref, name)
            used = ref.split("?", 1)[0].split("#", 1)[0]
            if used.endswith(".js") and used.startswith("assets/"):
                script = used[len("assets/"):]
                for target in script_refs.get(script, []):
                    resolve(f"assets/{script}", target, name)
                for state_name in () if script == "app.js" else script_names.get(script, []):
                    if not_kept_here(state_name, page.keeps):
                        errors.append(f"{name}: assets/{script}: {state_name} {outside}")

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
