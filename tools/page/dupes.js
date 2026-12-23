// Two page parts that name the same thing at the top of the page's one scope: the later one wins
// in silence (PR 78's ledgerCard took over the top bar's ledger windows). This fails on any name
// declared twice at the page's top level. Parts that open their own scope ((function (root) {),
// such as the sound and the music, are their own and are skipped. No build needed:
//   node tools/page/dupes.js
const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "../../crates/cli/assets/page");
const seen = new Map(), dupes = [];
for (const f of fs.readdirSync(dir).filter(f => f.endsWith(".js")).sort()) {
  const src = fs.readFileSync(path.join(dir, f), "utf8");
  const first = src.split("\n").find(l => l.trim() && !l.trim().startsWith("//")) || "";
  if (/^\s*\(function\b/.test(first)) continue;
  src.split("\n").forEach((l, i) => {
    const m = /^  (?:async\s+)?(?:function\*?\s+([A-Za-z_$][\w$]*)|(?:const|let|class)\s+([A-Za-z_$][\w$]*))/.exec(l);
    if (!m) return;
    const name = m[1] || m[2], at = f + ":" + (i + 1);
    if (seen.has(name)) dupes.push(name + "  " + seen.get(name) + "  " + at); else seen.set(name, at);
  });
}
if (dupes.length) { console.log("names declared twice at the page's top level:\n  " + dupes.join("\n  ")); process.exit(1); }
console.log("dupes: no name declared twice (" + seen.size + " names)");
