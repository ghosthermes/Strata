#!/bin/sh
# Every page test, on the built page. Build first:
#   cargo build --release -p strata-web --target wasm32-unknown-unknown
#   cargo run --release --bin strata -- game
cd "$(dirname "$0")/../.." || exit 1
fail=0
for t in tools/page/*.js; do
  echo "== $t"
  node "$t" || fail=1
done
if [ $fail = 0 ]; then echo "page tests: all pass"; else echo "page tests: FAILED"; fi
exit $fail
