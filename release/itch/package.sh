#!/bin/sh
# Package the built game for itch.io (item 45). No game code is touched.
#   sh release/itch/package.sh            # uses docs/index.html, the last released build
# Writes out/itch/strata-web-<version>.zip (index.html at the root, for the browser embed)
# and out/itch/strata-offline-<version>.html (the download). Checks before it writes:
#   - the page carries the version it claims (page/01-core.js), so the zip is named right;
#   - the claude.ai play log is guarded (window.claude.use), so it stays silent off claude.ai;
#   - the page asks for nothing over the network (no http(s) src, and no fetch but the play log's
#     one POST, sent only from itch.io), so it runs offline.
set -e
root=$(cd "$(dirname "$0")/../.." && pwd)
page="$root/docs/index.html"
ver=$(grep -o 'VERSION *= *"[0-9.]*"' "$root/crates/cli/assets/page/01-core.js" | grep -o '[0-9][0-9.]*')
[ -n "$ver" ] || { echo "no VERSION in page/01-core.js"; exit 1; }
grep -qF "VERSION = \"$ver\"" "$page" || { echo "docs/index.html is not build $ver: rebuild and copy first"; exit 1; }
grep -q 'claude.use) return' "$page" || { echo "play log is not guarded"; exit 1; }
# one call out is allowed and no other: the play log's POST to its receiver (item 533), made only
# where the page is played on itch.io and the player has not turned it off
if grep -oE 'fetch\([A-Za-z_]*' "$page" | grep -qv '^fetch(PLOG_URL$'; then echo "page reaches the network outside the play log"; exit 1; fi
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
(cd "$out/web" && zip -q -9 "../strata-web-$ver.zip" index.html)
rm -rf "$out/web"
ls -l "$out"
