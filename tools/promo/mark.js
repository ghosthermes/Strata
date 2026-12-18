// The square mark and favicon (item 536): the S of the logo as a core sample. Five layers,
// lightest at the top as the logo's are (page/03-menu.js), make the letter; the contradiction
// triangle, the one alarm mark, sits in the letter's upper notch in the Pigment pack's vermilion.
// Drawn on a 16 by 16 grid so the 16-pixel tab icon is the drawing itself, not a shrunk picture;
// bigger sizes are whole multiples of it, with the logo's cut line between the layers.
//   node tools/promo/mark.js            writes release/brand/* and the icon line in game.html
//   node tools/promo/mark.js --check    fails if either is out of step with this drawing
// No dependencies: the PNG, ICO and SVG are written here.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '../..');
const OUT = path.join(ROOT, 'release/brand');
const PAGE = path.join(ROOT, 'crates/cli/assets/game.html');

// 0 to 4 are the five layers (events, superstructure, relations, base, ground), ^ the triangle
const MARK = [
  '................',
  '..000000000000..',
  '.00000000000000.',
  '.00000000000000.',
  '.1111...........',
  '.1111.....^.....',
  '.1111....^^^....',
  '.2222222^^^^^22.',
  '.22222222222222.',
  '...........3333.',
  '...........3333.',
  '...........3333.',
  '.44444444444444.',
  '.44444444444444.',
  '..444444444444..',
  '................',
];
const N = 16;
// the Pigment pack's carbon, bone, faint and vermilion (page/01-core.js)
const BG = '#1a1513', FG = '#e9dcc2', FAINT = '#857a6c', TRI = '#d4492b';
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const toHex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
const BAND = [0, 0.16, 0.32, 0.5, 0.68].map(t => hex(FG).map((v, i) => Math.round(v + (hex(FAINT)[i] - v) * t)));
const ink = ch => ch === '.' ? hex(BG) : ch === '^' ? hex(TRI) : BAND[+ch];
// the rows where one layer ends and the next begins
const CUTS = []; { let last = null; MARK.forEach((r, y) => { const b = (r.match(/[0-4]/) || [null])[0]; if (b !== null && last !== null && b !== last) CUTS.push(y); if (b !== null) last = b; }); }

// the mark at any size: the grid at the largest whole multiple that fits, carbon round the rest
function pixels(size) {
  const s = Math.floor(size / N), pad = (size - s * N) >> 1, px = Buffer.alloc(size * size * 3), bg = hex(BG);
  for (let i = 0; i < size * size; i++) bg.forEach((v, k) => { px[i * 3 + k] = v; });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = ink(MARK[y][x]);
    for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) { const o = ((pad + y * s + dy) * size + pad + x * s + dx) * 3; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; }
  }
  // the cut between layers, as the logo has it; left out where a grid cell is under four pixels
  const t = s >= 4 ? Math.max(1, Math.round(s / 5)) : 0;
  for (const cy of CUTS) for (let dy = 0; dy < t; dy++) for (let x = 0; x < N * s; x++) {
    if (MARK[cy][Math.floor(x / s)] === '^') continue;
    const o = ((pad + cy * s + dy) * size + pad + x) * 3; px[o] = bg[0]; px[o + 1] = bg[1]; px[o + 2] = bg[2];
  }
  return px;
}

const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
const crc = b => { let c = -1; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) { const len = Buffer.alloc(4), sum = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type), data]); len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); }
function png(size) {
  const px = pixels(size), raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) px.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3);
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
// an .ico that holds PNGs, which every browser since 2010 reads
function ico(sizes) {
  const imgs = sizes.map(png), head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let at = head.length;
  sizes.forEach((s, i) => { const o = 6 + i * 16; head[o] = s; head[o + 1] = s; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(24, o + 6); head.writeUInt32LE(imgs[i].length, o + 8); head.writeUInt32LE(at, o + 12); at += imgs[i].length; });
  return Buffer.concat([head, ...imgs]);
}
function svg() {
  let r = '';
  MARK.forEach((row, y) => { for (let x = 0; x < N;) { const ch = row[x]; let w = 1; while (x + w < N && row[x + w] === ch) w++; if (ch !== '.') r += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="1" fill="' + toHex(ink(ch)) + '"/>'; x += w; } });
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges"><title>Strata</title><rect width="16" height="16" fill="' + BG + '"/>' + r + '</svg>\n';
}

// 16, 32, 48: browser tabs and shortcuts. 180: Apple's home screen. 192, 512: installed pages.
// 1024: stores and avatars.
const FILES = { 'favicon.ico': () => ico([16, 32, 48]), 'favicon.svg': () => Buffer.from(svg()) };
for (const s of [16, 32, 48, 64, 128, 180, 192, 256, 512, 1024]) FILES['strata-mark-' + s + '.png'] = () => png(s);
// the game is one file, so its tab icon rides inside it
const LINK = '<link rel="icon" type="image/png" sizes="32x32" href="data:image/png;base64,' + png(32).toString('base64') + '">';
const LINK_RE = /<link rel="icon"[^>]*>\n?/;

const check = process.argv.includes('--check');
let bad = 0;
if (!check) fs.mkdirSync(OUT, { recursive: true });
for (const [name, make] of Object.entries(FILES)) {
  const f = path.join(OUT, name), want = make();
  if (check) { if (!fs.existsSync(f) || !fs.readFileSync(f).equals(want)) { console.log('out of step: release/brand/' + name); bad++; } }
  else fs.writeFileSync(f, want);
}
const page = fs.readFileSync(PAGE, 'utf8');
if (check) { if (!page.includes(LINK)) { console.log('out of step: the icon line in crates/cli/assets/game.html'); bad++; } }
else {
  const next = LINK_RE.test(page) ? page.replace(LINK_RE, LINK + '\n') : page.replace('<title>Strata</title>\n', '<title>Strata</title>\n' + LINK + '\n');
  if (!next.includes(LINK)) { console.log('game.html has no <title>Strata</title> line to put the icon under'); process.exit(1); }
  if (next !== page) fs.writeFileSync(PAGE, next);
}
if (bad) { console.log('run: node tools/promo/mark.js'); process.exit(1); }
console.log(check ? 'mark: in step' : 'mark: wrote ' + Object.keys(FILES).length + ' files to release/brand and the icon line in game.html');
