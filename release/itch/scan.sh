#!/bin/sh
# Run the AI-voice scan over the store page: each prose line of PAGE.md becomes a `text = ` line.
set -e
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
grep -v '^\s*$' "$here/PAGE.md" | grep -v '^|' | grep -v '^#' | grep -v '`' \
  | sed 's/^- //; s/\*\*\[check[^]]*\]\*\*//g; s/\*\*//g; s/^/text = /' > "$tmp/page.txt"
python3 "$here/../../docs/voice-scan.py" "$tmp/page.txt" "$@"
