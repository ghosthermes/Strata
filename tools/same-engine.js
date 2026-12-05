// Prints the world checksum year by year from the browser engine (the wasm), for comparison with
// `cargo run --release -p strata-web --example sums`. Usage: node tools/same-engine.js [wasm]
const fs = require("fs");
const wasm = process.argv[2] || "target/wasm32-unknown-unknown/release/strata_web.wasm";
WebAssembly.instantiate(fs.readFileSync(wasm), {}).then(({ instance }) => {
  const x = instance.exports;
  for (const seed of [11, 77, 4242, 909]) {
    x.new_game_at(seed, -1, 0);
    console.log(seed, "map", (x.map_print() >>> 0).toString(16).padStart(8, "0"));
    for (let y = 1; y <= 120; y++) {
      for (let m = 0; m < 12; m++) x.step();
      if (y % 10 === 0) console.log(seed, y, (x.checksum() >>> 0).toString(16).padStart(8, "0"));
    }
  }
});
