#!/bin/sh
# The four CI checks of .github/workflows/check.yml, run here instead (item 498: GitHub Actions
# is out of minutes until January). Same commands as the jobs, one after another:
#   sh tools/gate.sh            # all four, about two hours on four cores
#   sh tools/gate.sh quick      # page and same-engine only, for changes outside crates/sim
#                               # (check.yml makes the same cut by itself: item 651)
# Writes out/gate/<check>.log and prints one line per check. Say in the PR that it passed here.
cd "$(dirname "$0")/.." || exit 1
mkdir -p out/gate
fail=0
run() {
  name=$1; shift
  start=$(date +%s)
  if sh -c "$*" > "out/gate/$name.log" 2>&1; then r=pass; else r=FAIL; fail=1; fi
  echo "$r  $name  ($(( ($(date +%s) - start) / 60 )) min, out/gate/$name.log)"
}
rustup target add wasm32-unknown-unknown > /dev/null 2>&1
run page 'cargo build --release -p strata-web --target wasm32-unknown-unknown && cargo run --release --bin strata -- game && node tools/page/dupes.js && node tools/page/boundary.js && node tools/page/smoke.js && node tools/page/pacing.js && node tools/page/ledger.js && node tools/page/helpers.js && { [ ! -f tools/page/rate.js ] || node tools/page/rate.js; }'
run same-engine 'tools/same-engine.sh'
if [ "$1" != quick ]; then
  run test 'cargo test --release --workspace -- --skip every_option_bites'
  run bite 'cargo test --release -p strata-sim --test bite'
fi
echo "head $(git rev-parse --short HEAD)"
exit $fail
