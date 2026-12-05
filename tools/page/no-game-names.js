// Page test, rule 387 (Raven, 4 Dec 2026): player text never names another game. Design
// credits belong in code comments, the docs and the CHANGELOG. Reads the page's sources, its text
// files and the engine's data files, skipping comments. No browser needed:  node tools/page/no-game-names.js
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const GAMES = /Victoria( 3)?|Crusader Kings|\bVic ?3\b|\bCK ?3\b|Dwarf Fortress|RimWorld|Songs of Syx|Noita|Paradox|Minecraft|Terraria|Europa Universalis|Stellaris|Frostpunk|Factorio/;
const files = [];
const pageDir = path.join(ROOT, 'crates/cli/assets/page');
for (const f of fs.readdirSync(pageDir)) if (f.endsWith('.js')) files.push([path.join(pageDir, f), 'js']);
files.push([path.join(ROOT, 'crates/cli/assets/game.html'), 'html']);
const textDir = path.join(ROOT, 'crates/cli/assets/text');
for (const f of fs.readdirSync(textDir)) if (f.endsWith('.txt')) files.push([path.join(textDir, f), 'data']);
const dataDir = path.join(ROOT, 'crates/sim/data');
for (const f of fs.readdirSync(dataDir)) if (f.endsWith('.txt')) files.push([path.join(dataDir, f), 'data']);
// the part of a line of script outside a // comment (a // inside a string, as in a URL, is kept)
const code = line => {
  let q = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; }
    else if (c === '"' || c === "'" || c === '`') q = c;
    else if (c === '/' && line[i + 1] === '/') return line.slice(0, i);
  }
  return line;
};
const hits = [];
for (const [f, kind] of files) {
  fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    const t = kind === 'data' ? (line.trimStart().startsWith('#') ? '' : line) : kind === 'js' ? code(line) : line.replace(/<!--.*?-->/g, '');
    const m = t.match(GAMES);
    if (m) hits.push(path.relative(ROOT, f) + ':' + (i + 1) + ' names ' + m[0]);
  });
}
for (const h of hits) console.log('FAIL ' + h);
console.log(hits.length ? hits.length + ' places name another game in player text' : 'ok   no player text names another game (' + files.length + ' files)');
process.exit(hits.length ? 1 : 0);
