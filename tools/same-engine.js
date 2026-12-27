// Prints the world checksum year by year from the browser engine (the wasm), for comparison with
// `cargo run --release -p strata-web --example sums`. Usage: node tools/same-engine.js [wasm]
const fs = require("fs");
const wasm = process.argv[2] || "target/wasm32-unknown-unknown/release/strata_web.wasm";
WebAssembly.instantiate(fs.readFileSync(wasm), {}).then(({ instance }) => {
  const x = instance.exports;
  const sum = (n) => (n >>> 0).toString(16).padStart(8, "0");
  for (const [seed, start] of [[11, 0], [77, 80], [4242, 160], [909, 240]]) {
    x.new_game_at(seed, -1, start);
    console.log(seed, "map", sum(x.map_print()));
    console.log(seed, start, sum(x.checksum()));
    for (let y = 1; y <= 40; y++) {
      for (let d = 0; d < 360; d++) x.step();
      console.log(seed, start + y, sum(x.checksum()));
    }
  }
});
