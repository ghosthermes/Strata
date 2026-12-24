// Item 870, the boundary rule. The page is to read the engine through one frame a beat and change
// it through one queue of orders, so that the engine can move to a core of its own (item 221)
// behind one file. Until the existing calls are folded in, this holds the line: it counts the
// direct engine calls (X.name( and RAW.name() in every page part and fails when a part's count
// rises above its pinned figure, or a part not on the list starts calling the engine. A new system
// adds a field to a frame in 04-data.js or an order to the queue, not a call of its own.
// When a part's count falls, pin the lower figure:  BOUNDARY_PIN=1 node tools/page/boundary.js
// No build needed:  node tools/page/boundary.js
const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "../../crates/cli/assets/page");
const pinFile = path.join(__dirname, "boundary-budget.json");
const FREE = new Set(["01-core.js", "04-data.js", "14-helpers.js"]); // where the engine is made, where frames are read, and the helper engines (869), which are not the live one
const CALL = /\b(?:X|RAW)\.[a-z_][a-z0-9_]*\(/g;
const now = {};
for (const f of fs.readdirSync(dir).filter(f => f.endsWith(".js")).sort()) {
  if (FREE.has(f)) continue;
  const src = fs.readFileSync(path.join(dir, f), "utf8").split("\n").filter(l => !l.trim().startsWith("//")).join("\n");
  const n = (src.match(CALL) || []).length;
  if (n) now[f] = n;
}
const total = o => Object.values(o).reduce((a, b) => a + b, 0);
if (process.env.BOUNDARY_PIN) {
  fs.writeFileSync(pinFile, JSON.stringify(now, null, 2) + "\n");
  console.log("boundary: pinned " + total(now) + " direct engine calls in " + Object.keys(now).length + " parts");
  process.exit(0);
}
const pin = JSON.parse(fs.readFileSync(pinFile, "utf8"));
const up = [], down = [];
for (const f of new Set([...Object.keys(now), ...Object.keys(pin)])) {
  const a = pin[f] || 0, b = now[f] || 0;
  if (b > a) up.push(f + "  " + a + " to " + b);
  if (b < a) down.push(f + "  " + a + " to " + b);
}
if (up.length) {
  console.log("boundary: direct engine calls rose (item 870). Read through a frame in 04-data.js or send an order instead:\n  " + up.join("\n  "));
  process.exit(1);
}
if (down.length) console.log("boundary: fewer calls than pinned, pin the lower figures with BOUNDARY_PIN=1:\n  " + down.join("\n  "));
console.log("boundary: " + total(now) + " direct engine calls in " + Object.keys(now).length + " parts, none above its pin (" + total(pin) + ")");
