#!/bin/sh
# The browser engine and the native engine must tell the same history: tests and bots run
# native, players run the wasm. Prints nothing and exits 0 when they agree.
set -e
cargo build -q --release -p strata-web --target wasm32-unknown-unknown
cargo run -q --release -p strata-web --example sums > target/sums-native.txt
node tools/same-engine.js > target/sums-wasm.txt
if ! diff target/sums-native.txt target/sums-wasm.txt > target/sums.diff; then
  echo "The browser engine and the native engine have diverged (seed, year, checksum):"
  head -20 target/sums.diff
  exit 1
fi
echo "same engine: $(wc -l < target/sums-native.txt) checksums agree"
