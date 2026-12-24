#!/bin/sh
# Package the built game for itch.io (item 45). No game code is touched.
#   sh release/itch/package.sh            # uses docs/index.html, the last released build
# Writes out/itch/strata-web-<version>.zip (index.html at the root, for the browser embed)
# and out/itch/strata-offline-<version>.html (the download). Checks before it writes:
#   - (item 723) the zip also carries the last build before a change of rules, from
#     release/itch/legacy/<version>.html, as legacy/<version>.html, and index.html is stamped with
#     its place (`/*OLDER*/null`) so a game begun under the old rules opens there. The download
#     stays one file and carries no older build;
#   - the page carries the version it claims (page/01-core.js), so the zip is named right;
#   - the claude.ai play log is guarded (window.claude.use), so it stays silent off claude.ai;
#   - the page asks for nothing over the network (no http(s) src, and no fetch but the play log's
#     one POST, sent only from itch.io), so it runs offline.
set -e
root=$(cd "$(dirname "$0")/../.." && pwd)
page="$root/docs/index.html"
grep -qi "<meta charset" "$page" || { echo "docs/index.html has no charset line: copy out/game/strata.html, not out/game/index.html"; exit 1; }
ver=$(grep -o 'VERSION *= *"[0-9.]*"' "$root/crates/cli/assets/page/01-core.js" | grep -o '[0-9][0-9.]*')
[ -n "$ver" ] || { echo "no VERSION in page/01-core.js"; exit 1; }
grep -qF "VERSION = \"$ver\"" "$page" || { echo "docs/index.html is not build $ver: rebuild and copy first"; exit 1; }
grep -q 'claude.use) return' "$page" || { echo "play log is not guarded"; exit 1; }
# one call out is allowed and no other: the play log's POST to its receiver (item 533), made only
# where the page is played on itch.io and the player has not turned it off
# (item 808) and one read: the instrument sets' summed hours from the same receiver, once a day,
# only where the play log may send (PL.net, logs on and answered)
if grep -oE 'fetch\([A-Za-z_]*' "$page" | grep -qvE '^fetch\((PLOG_URL|KIT_SUMS)$'; then echo "page reaches the network outside the play log"; exit 1; fi
if grep -q 'fetch(KIT_SUMS' "$page"; then grep -q 'if (!PL.net || !plogOn || !plogPick) return;' "$page" || { echo "the sets' read is not held to the play log's yes on itch.io"; exit 1; }; fi
if grep -q 'fetch(PLOG_URL' "$page"; then grep -q 'itch\\.(zone|io)' "$page" || { echo "play log is not held to itch.io"; exit 1; }; fi
if grep -qE 'src="https?:' "$page"; then echo "page reaches the network"; exit 1; fi
# a stylesheet or font asked for by href, @import or url() reaches the network too, and the store page
# promises no network calls: refuse to package a page that makes one
if grep -qE 'href="https?:|@import|url\(["'"'"']?https?:' "$page"; then
  echo "page asks the network for:"; grep -oE 'href="https?:[^"]{0,60}|@import[^;]{0,60}|url\(["'"'"']?https?:[^)]{0,60}' "$page" | sort -u; exit 1
fi
out="$root/out/itch"; rm -rf "$out"; mkdir -p "$out/web"
cp "$page" "$out/web/index.html"
cp "$page" "$out/strata-offline-$ver.html"
older=$(ls "$root"/release/itch/legacy/*.html 2>/dev/null | sort -V | tail -1)
if [ -n "$older" ]; then
  ov=$(basename "$older" .html)
  grep -q '/\*OLDER\*/null' "$page" || { echo "page has no /*OLDER*/null to stamp"; exit 1; }
  if grep -oE 'fetch\([A-Za-z_]*' "$older" | grep -qv '^fetch(PLOG_URL$'; then echo "legacy $ov reaches the network outside the play log"; exit 1; fi
  if grep -qE 'src="https?:|href="https?:|@import' "$older"; then echo "legacy $ov reaches the network"; exit 1; fi
  mkdir -p "$out/web/legacy"; cp "$older" "$out/web/legacy/$ov.html"
  sed -i "s#/\*OLDER\*/null#{at:\"legacy/$ov.html\",v:\"$ov\"}#" "$out/web/index.html"
  grep -qF "{at:\"legacy/$ov.html\",v:\"$ov\"}" "$out/web/index.html" || { echo "stamp failed"; exit 1; }
  echo "zip carries legacy/$ov.html"
else
  # Wuliuan changed the rules: a save from before it opens only in the older build, so the
  # itch zip is not made without one (saves thread, 24 Dec).
  echo "no release/itch/legacy/*.html: a game begun under older rules would have no way back"; exit 1
fi
(cd "$out/web" && zip -q -9 -r "../strata-web-$ver.zip" .)
rm -rf "$out/web"
ls -l "$out"
