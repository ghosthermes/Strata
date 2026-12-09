#!/usr/bin/env python3
"""Flag the "AI voice" in Strata's game text.

Reads the patterns in docs/voice-never.txt and the kept exceptions in docs/voice-allow.txt,
pulls the player-facing words out of the text data and the page's strings, and prints each hit
as  file:line  ID tier  the line.  The flavour guide's "Never" tab explains each pattern, with a
bad and a better example: https://claude.ai/artifact/3jSxteV24iCCt6JwdJ8eWg

    python3 docs/voice-scan.py                 # every game text file
    python3 docs/voice-scan.py FILE...         # only these (say, the files a branch touched)
    python3 docs/voice-scan.py --ban           # ban tier only, no "look" hits
    python3 docs/voice-scan.py --strict FILE   # exit 1 on any ban hit (for a check before a PR)

A hit is a question, not a verdict. A "ban" hit is rewritten or listed in voice-allow.txt with
a reason; a "look" hit is read against the weight rule and kept only if its form is the
mechanic. Standard library only.
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"

# Where game text lives. Data files are `key = value`; the page's JS holds UI strings.
DEFAULT_GLOBS = [
    "crates/sim/data/*.txt",
    "crates/cli/assets/text/*.txt",
    "crates/cli/assets/page/*.js",
]
# Keys whose values a player reads. Others (effects, when, creeds...) are engine data.
TEXT_KEYS = {
    "text", "title", "option", "done", "omen", "words", "stage", "why", "help", "label",
    "name", "propaganda", "cast", "fail", "win", "lose",
}
# Flavour (cards, results, legends, omens) as against tooltips and reference text: the
# structural checks (closing zinger, same shape) only make sense on flavour.
FLAVOUR_KEYS = {"text", "title", "option", "done", "omen", "stage", "propaganda"}
REFERENCE_FILES = {"glossary.txt", "help.txt", "about.txt", "goods.txt"}

KV = re.compile(r"^\s*([a-z_]+)\s*=\s*(.+?)\s*$")
JS_STRING = re.compile(r"""(['"`])((?:(?!\1)[^\\\n]|\\.){12,400})\1""")
SENTENCE_END = re.compile(r"(?<=[.!?])\s+(?=[A-Z{\"'])")


def load_patterns():
    pats = []
    for raw in (DOCS / "voice-never.txt").read_text(encoding="utf-8").splitlines():
        if not raw.strip() or raw.lstrip().startswith("#"):
            continue
        parts = [p.strip() for p in raw.split(" | ")]
        if len(parts) != 4:
            sys.exit(f"voice-never.txt: cannot read pattern line: {raw}")
        pid, tier, rx, note = parts
        pats.append((pid, tier, re.compile(rx, re.IGNORECASE), note))
    return pats


def load_allow():
    allow = []
    path = DOCS / "voice-allow.txt"
    if path.exists():
        for raw in path.read_text(encoding="utf-8").splitlines():
            if not raw.strip() or raw.lstrip().startswith("#"):
                continue
            parts = [p.strip() for p in raw.split(" | ")]
            if len(parts) >= 3:
                allow.append((parts[0], parts[1], parts[2]))
    return allow


def is_sentence(s):
    """A JS string worth reading: at least three words and a capital or a full stop."""
    words = s.split()
    return len(words) >= 3 and (s[:1].isupper() or s.rstrip().endswith("."))


def pieces(path):
    """Yield (line number, key, text) for every player-facing bit of text in a file."""
    rel = path.name
    lines = path.read_text(encoding="utf-8").splitlines()
    if path.suffix == ".js":
        for n, line in enumerate(lines, 1):
            if line.lstrip().startswith("//"):
                continue
            for m in JS_STRING.finditer(line):
                s = m.group(2)
                if "${" in s or "<" in s[:2] or not is_sentence(s):
                    continue
                yield n, "js", s
        return
    for n, line in enumerate(lines, 1):
        if line.lstrip().startswith("#"):
            continue
        m = KV.match(line)
        if not m or m.group(1) not in TEXT_KEYS:
            continue
        key, val = m.group(1), m.group(2)
        if key == "option" and "|" in val:
            fields = [f.strip() for f in val.split("|")]
            yield n, "option", fields[0]          # the button
            if len(fields) > 1 and fields[-1] and not re.match(r"^-?\d", fields[-1]):
                yield n, "done", fields[-1]       # the legend line
            continue
        if key == "stage" and "|" in val:
            yield n, "done", val.split("|")[-1].strip()
            continue
        yield n, key, val


def sentences(s):
    return [x.strip() for x in SENTENCE_END.split(s.strip()) if x.strip()]


def shape(s):
    """Rough rhythm of a line: 'S' for a short sentence, 'L' for a long one."""
    return "".join("S" if len(x.split()) <= 5 else "L" for x in sentences(s))


def main(argv):
    strict = "--strict" in argv
    ban_only = "--ban" in argv or strict
    args = [a for a in argv if not a.startswith("--")]
    if args:
        files = [Path(a).resolve() for a in args]
    else:
        files = sorted({p for g in DEFAULT_GLOBS for p in ROOT.glob(g)})
    pats = load_patterns()
    allow = load_allow()

    hits = []

    def allowed(pid, rel, text):
        return any(a[0] == pid and a[1] == rel and a[2] in text for a in allow)

    def hit(rel, n, pid, tier, text, note):
        if ban_only and tier != "ban":
            return
        if allowed(pid, rel, text):
            return
        hits.append((rel, n, pid, tier, text, note))

    for path in files:
        if path.suffix not in (".txt", ".js") or not path.exists():
            continue
        try:
            rel = str(path.relative_to(ROOT))
        except ValueError:
            rel = str(path)
        flavour_file = path.suffix == ".txt" and path.name not in REFERENCE_FILES
        shapes = {}
        for n, key, text in pieces(path):
            for pid, tier, rx, note in pats:
                # The question mark belongs on a dilemma's title and text; flag it elsewhere.
                if pid == "N11" and key in ("title", "text", "option", "js"):
                    continue
                # Lists of three are the norm in reference text; read them in flavour only.
                if pid == "N09" and not (flavour_file and key in FLAVOUR_KEYS):
                    continue
                if rx.search(text):
                    hit(rel, n, pid, tier, text, note)
            if flavour_file and key in FLAVOUR_KEYS:
                ss = sentences(text)
                if len(ss) >= 2 and len(ss[-1].split()) <= 4:
                    hit(rel, n, "N05", "look", text, "closing zinger: a short last sentence")
                sh = shape(text)
                if len(sh) >= 2:
                    shapes.setdefault(sh[-2:], []).append(n)
        if flavour_file:
            for sh, ns in shapes.items():
                if sh in ("SS", "LS") and len(ns) >= 3:
                    hit(rel, ns[0], "N17", "look",
                        f"{len(ns)} lines end {'short, short' if sh == 'SS' else 'long, then short'} (lines {', '.join(map(str, ns[:12]))}{'...' if len(ns) > 12 else ''})",
                        "same shape across the set: vary it, or cut the tail")

    for rel, n, pid, tier, text, note in hits:
        excerpt = text if len(text) <= 140 else text[:137] + "..."
        print(f"{rel}:{n}  {pid} {tier}  {excerpt}")
    bans = sum(1 for h in hits if h[3] == "ban")
    looks = len(hits) - bans
    print(f"\n{bans} ban, {looks} look. Patterns: docs/voice-never.txt. Why and how: the flavour guide's Never tab.",
          file=sys.stderr)
    return 1 if strict and bans else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
