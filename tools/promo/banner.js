// Store banners (item 515): three concepts for the itch.io header, cut with the game's own
// first woodcut carving (tools/promo/first-cuts.js), the core-sample logo glyphs (page/03-menu.js) and the
// Pigment pack's inks. Run after `cargo run --release --bin strata -- game`:
//   node tools/promo/banner.js
// Writes out/promo/banner/{core,press,march}-1920x500.png (itch shows its header up to 960 wide).
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '../..');
const OUT = path.join(ROOT, 'out/promo/banner');
const src = fs.readFileSync(path.join(ROOT, 'tools/promo/first-cuts.js'), 'utf8').split('\n');
// the helpers and the three scenes, as the game has them (from WC_W to the end of WC_SCENES)
const from = src.findIndex(l => l.includes('const WC_W')), to = src.findIndex((l, i) => i > from && /^  };/.test(l));
const WOOD = src.slice(from, to + 1).join('\n');

const PAGE = String.raw`
const P = { bg: "#1a1513", panel: "#231c19", deep: "#120e0d", line: "#3a2e28", line2: "#5a4739", fg: "#e9dcc2", dim: "#b9aa8f", faint: "#857a6c",
  yellow: "#d3a03a", blue: "#4d82b6", red: "#d4492b", purple: "#9b6aa6", hunger: "#a8333b", growth: "#5fa38b", c2: "#857a6c", c3: "#574d44" };
const C = k => P[k], esc = s => s;
__WOOD__
const LOGO = [
  [".####.", "##..##", "##....", "##....", ".####.", "....##", "....##", "##..##", "##..##", ".####."],
  ["######", "######", "..##..", "..##..", "..##..", "..##..", "..##..", "..##..", "..##..", "..##.."],
  ["#####.", "##..##", "##..##", "##..##", "#####.", "####..", "##.##.", "##..##", "##..##", "##..##"],
  ["...##...", "..####..", "..#^^#..", ".##^^##.", ".#^^^^#.", "##^^^^##", "########", "##....##", "##....##", "##....##"],
];
const WORD = [0, 1, 2, 3, 1, 3];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => "rgb(" + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t)).join(",") + ")";
const logoW = q => WORD.reduce((a, k) => a + LOGO[k][0].length + 2, -2) * q;
// the logo as the game draws it: five bands lightest at the top, a cut between them, the triangle
function logo(g, x, y, q, o = {}) {
  const band = [0, 0.16, 0.32, 0.5, 0.68].map(t => mix(P.fg, P.faint, t));
  let x0 = 0;
  for (const k of WORD) {
    const G = LOGO[k];
    for (let r = 0; r < 10; r++) for (let c = 0; c < G[r].length; c++) {
      const ch = G[r][c]; if (ch === ".") continue;
      g.fillStyle = ch === "^" ? (o.tri || P.line2) : band[r >> 1]; g.fillRect(x + (x0 + c) * q, y + r * q, q, q);
    }
    x0 += G[0].length + 2;
  }
  g.fillStyle = o.cut || P.bg; const t = Math.max(1, q >> 2);
  if (o.atop) g.globalCompositeOperation = "source-atop";   // the cut on the letters only, where nothing lies behind the word
  for (let b = 1; b < 5; b++) g.fillRect(x, y + b * 2 * q - t, logoW(q), t);
  g.globalCompositeOperation = "source-over";
}
// carve a field the way the game cuts a woodcut: tone, gouge angle, pigment
function carve(g, W, H, field, pig = P.red, ox = 0, oy = 0) {
  const img = g.createImageData(W, H), px = img.data, INK = hex(P.deep), PAPER = hex(P.fg), PIG = hex(pig);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const f = field(x, y); if (!f) { px[(y * W + x) * 4 + 3] = 0; continue; }
    const [t, ang, p] = f, u = x * Math.sin(ang) + y * Math.cos(ang);
    const cv = 0.5 + 0.5 * Math.sin(u * 2.1 + Math.sin(x * 0.07 + y * 0.05) * 1.3);
    const col = p ? (cv > 0.82 ? INK : PIG) : cv < t ? PAPER : INK, o = (y * W + x) * 4;
    px[o] = col[0]; px[o + 1] = col[1]; px[o + 2] = col[2]; px[o + 3] = 255;
  }
  g.putImageData(img, ox, oy);
}
function canvas(W, H) { const c = document.createElement("canvas"); c.width = W; c.height = H; c.style.cssText = "display:block;width:" + W * (1920 / W) + "px;height:" + H * (1920 / W) + "px;image-rendering:pixelated"; return c; }

// ---- A. The core sample: the world above, the word cut through the strata below ----
// (the store's other shapes, item 536, are the same picture on another sheet: W by H dots, the
// ground line at sky, the word q dots to the cell with its top at ly)
function core(W = 480, H = 125, sky = 30, q = 6, ly = 52) {
  const c = canvas(W, H), g = c.getContext("2d"), rnd = wcRand(7);
  const mx = (W >> 1) - 240, surf = x => sky + Math.round(Math.sin((x - mx) / 37) * 1.5);   // the scene keeps its places about the middle
  const crowd = Array.from({ length: 16 }, (_, k) => [mx + 150 + k * 14 + rnd() * 4, sky - 13 + (k % 2)]);
  const chim = [[404, 4], [420, 0], [436, 6]].map(([x, t]) => [mx + x, sky - 30 + t]);
  const deep = Math.round((H - sky - 3) / 5);
  // five layers, each with its own grain, folded and broken by a fault at x 330
  const layer = (x, y) => { const f = x > mx + 330 ? 5 : 0; let d = y - sky - 3 - f - Math.sin((x - mx) / 61) * 3; return Math.max(0, Math.min(4, Math.floor(d / deep))); };
  const field = (x, y) => {
    for (const [hx, hy] of crowd) { const f = wcPerson(x, y, hx, hy); if (f) return f; }
    if (x > mx + 112 && x < mx + 126 && y > sky - 22 && y < sky - 12) return [0, 0, 1];                 // the banner the crowd carries
    if (x === mx + 112 && y >= sky - 24 && y < sky) return [0, 0, 0];
    if (x > mx + 392 && x < mx + 462 && y > sky - 16 && y < sky) return (y > sky - 12 && y < sky - 8 && (x - mx - 395) % 9 < 4) ? [0.9, 0, 0] : [0.08, 1.57, 0];   // the works
    for (const [cx, top] of chim) { if (x > cx && x < cx + 5 && y > top + 2 && y < sky - 15) return [0.05, 0, 0]; const dy = top + 2 - y, dx = x - cx - 2 - dy * 0.8; if (dy > 0 && dy < 14 && dx * dx < 4 + dy) return [0.7, 0.3, 0]; }
    if (y < surf(x)) { const r = Math.hypot(x - mx - 60, y - sky); return r < 10 ? [0.95, 0, 0] : [0.55 + 0.35 * (1 - y / sky) * (Math.floor(Math.atan2(y - sky, x - mx - 60) * 12) % 2 ? 1 : 0.6), 0, 0]; }
    if (y < surf(x) + 3) return [0.15, 0, 0];
    if (Math.abs(x - mx - 330 - (y - sky) * 0.15) < 0.8) return [0, 0, 0];                       // the fault
    const L = layer(x, y);
    return [[0.7, 0.52, 0.36, 0.22, 0.1][L], [0.15, 1.2, 2.5, 0.6, 2.0][L], 0];
  };
  carve(g, W, H, field);
  // the word, cut clean through the core
  const lw = logoW(q), lx = (W >> 1) - (lw >> 1);
  // an outline a pixel wide round every letter, so the word reads cut into the rock
  const t = document.createElement("canvas"); t.width = W; t.height = H; const tg = t.getContext("2d");
  logo(tg, lx, ly, q, { tri: P.red, cut: P.deep });
  const d = tg.getImageData(0, 0, W, H).data; g.fillStyle = P.deep;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (!d[(y * W + x) * 4 + 3] && (d[(y * W + x + 1) * 4 + 3] || d[(y * W + x - 1) * 4 + 3] || d[((y + 1) * W + x) * 4 + 3] || d[((y - 1) * W + x) * 4 + 3])) g.fillRect(x - 1, y - 1, 3, 3);
  g.drawImage(t, 0, 0);
  return c;
}

// ---- B. The press: a masthead with the three woodcuts the game cuts for its events ----
function press() {
  const W = 960, H = 250, c = canvas(W, H), g = c.getContext("2d");
  g.fillStyle = P.bg; g.fillRect(0, 0, W, H);
  g.fillStyle = P.line2; g.fillRect(16, 14, W - 32, 2); g.fillRect(16, H - 16, W - 32, 2); g.fillRect(16, 19, W - 32, 1); g.fillRect(16, H - 20, W - 32, 1);
  const cuts = [
    ["harvest", { hunger: 0.31, months: 5, idle: 9000, head: 1000 }, "THE HARVEST", "hunger 31%"],
    ["strike", { out: 14000, head: 1000, level: 3, lit: 0.3 }, "THE STRIKE", "14,000 out"],
    ["overturn", { crowd: 22000, head: 1000 }, "THE OVERTURNING", "year 90"]];
  const x0 = 198, gap = 8, wy = 48;
  cuts.forEach(([n, d, t, s], i) => {
    const x = x0 + i * (240 + gap), f = WC_SCENES[n](d, wcRand(wcSeed(n + 7)));
    carve(g, 240, 104, f, n === "overturn" ? P.red : P.yellow, x, wy);
    g.strokeStyle = P.deep; g.lineWidth = 2; g.strokeRect(x + 1, wy + 1, 238, 102);
    g.font = "600 12px 'Atkinson Hyperlegible Mono'"; g.fillStyle = P.dim; g.textBaseline = "top"; g.fillText(t, x, wy + 112);
    g.fillStyle = P.yellow; g.textAlign = "right"; g.fillText(s, x + 240, wy + 112); g.textAlign = "left";
  });
  logo(g, 24, 64, 3, { tri: P.red });
  g.font = "italic 15px Spectral"; g.fillStyle = P.dim; g.fillText("Grand strategy on", 24, 104); g.fillText("a Marxist engine.", 24, 122);
  g.font = "12px 'Atkinson Hyperlegible Mono'"; g.fillStyle = P.faint; g.fillText("EARLY ACCESS", 24, 168); g.fillText("FREE IN THE BROWSER", 24, 184);
  g.font = "12px 'Atkinson Hyperlegible Mono'"; g.fillStyle = P.faint; g.textAlign = "right"; g.fillText("Every picture is cut from the event's own figures.", W - 28, 202); g.textAlign = "left";
  return c;
}

// ---- C. The march: the realm's classes as counted figures, few on top, many below ----
function march() {
  const W = 480, H = 125, c = canvas(W, H), g = c.getContext("2d");
  g.fillStyle = P.bg; g.fillRect(0, 0, W, H);
  // a counted figure, 5 by 9, capped, as the game's rows draw them
  const FIG = ["..#..", ".###.", "..#..", "#####", "#.#.#", "#.#.#", "..#..", ".#.#.", ".#.#."];
  const rows = [["capital", 1, P.fg], ["landlords", 1, mix(P.fg, P.faint, 0.16)], ["petty owners", 3, mix(P.fg, P.faint, 0.35)], ["proletariat", 16, mix(P.fg, P.faint, 0.55)], ["unwaged", 5, P.yellow]];
  const top = 3, rh = 24, fx = 262;
  rows.forEach(([name, n, col], i) => {
    const y = top + i * rh;
    g.fillStyle = P.line; g.fillRect(fx - 8, y + rh - 4, W - fx, 1);
    for (let k = 0; k < n; k++) { const x = fx + k * 13; g.fillStyle = col; FIG.forEach((r, ry) => [...r].forEach((ch, rx) => { if (ch === "#") g.fillRect(x + rx * 2, y + 2 + ry * 2, 2, 2); })); }
  });
  g.fillStyle = P.deep; g.fillRect(0, 0, 198, H);
  logo(g, 14, 26, 3, { tri: P.red, cut: P.deep });
  c._labels = rows.map(([name], i) => [name, top + i * rh]);
  c._tag = ["Grand strategy on a Marxist engine.", "One figure is 2,000 people."];
  return c;
}
// ---- The word alone on nothing (item 536): for a store to lay over its own pictures. The same
// dark line round every letter as on the core banner keeps it readable on white and on black. ----
function word() {
  const q = 6, pad = 2, W = logoW(q) + pad * 2, H = 10 * q + pad * 2, c = canvas(W, H), g = c.getContext("2d");
  const t = document.createElement("canvas"); t.width = W; t.height = H; const tg = t.getContext("2d");
  logo(tg, pad, pad, q, { tri: P.red, cut: P.deep, atop: true });
  const d = tg.getImageData(0, 0, W, H).data; g.fillStyle = P.deep;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (!d[(y * W + x) * 4 + 3] && (d[(y * W + x + 1) * 4 + 3] || d[(y * W + x - 1) * 4 + 3] || d[((y + 1) * W + x) * 4 + 3] || d[((y - 1) * W + x) * 4 + 3])) g.fillRect(x - 1, y - 1, 3, 3);
  g.drawImage(t, 0, 0);
  return c;
}
// a drawing as a PNG, every dot k pixels square
function big(c, k) { const o = document.createElement("canvas"); o.width = c.width * k; o.height = c.height * k; const g = o.getContext("2d"); g.imageSmoothingEnabled = false; g.drawImage(c, 0, 0, o.width, o.height); return o.toDataURL("image/png").split(",")[1]; }
window.__banners = { core, press, march, word, big };
`;

// `node tools/promo/banner.js store` writes the store's other shapes instead (item 536), into
// release/brand: the wide cover (21:9), the social card and the word alone on nothing.
const STORE = [
  ['strata-wide-2520x1080.png', () => __banners.big(__banners.core(504, 216, 58, 8, 102), 5)],
  ['strata-social-1200x630.png', () => __banners.big(__banners.core(600, 315, 76, 10, 150), 2)],
  ['strata-logo-1120x256.png', () => __banners.big(__banners.word(), 4)],
];
(async () => {
  const b = await chromium.launch();
  if (process.argv[2] === 'store') {
    const p = await b.newPage(), dir = path.join(ROOT, 'release/brand');
    await p.setContent('<!DOCTYPE html><body></body>');
    await p.evaluate(s => { const e = document.createElement('script'); e.textContent = s; document.head.appendChild(e); }, PAGE.replace('__WOOD__', WOOD));
    fs.mkdirSync(dir, { recursive: true });
    for (const [name, make] of STORE) { fs.writeFileSync(path.join(dir, name), Buffer.from(await p.evaluate(make), 'base64')); console.log('wrote release/brand/' + name); }
    await b.close(); return;
  }
  fs.mkdirSync(OUT, { recursive: true });
  const p = await b.newPage({ viewport: { width: 1920, height: 500 } });
  await p.setContent('<!DOCTYPE html><html><head><link href="https://fonts.googleapis.com/css2?family=Spectral:ital,wght@0,400;1,400&family=Atkinson+Hyperlegible+Mono:wght@400;600&display=swap" rel="stylesheet"><style>body{margin:0;background:#1a1513;position:relative}</style></head><body></body></html>');
  await p.evaluate(s => { const e = document.createElement('script'); e.textContent = s; document.head.appendChild(e); }, PAGE.replace('__WOOD__', WOOD));
  await p.evaluate(() => document.fonts.load("italic 17px Spectral").then(() => document.fonts.load("600 12px 'Atkinson Hyperlegible Mono'")));
  for (const n of ['core', 'press', 'march']) {
    await p.evaluate(n => {
      document.body.innerHTML = ''; const c = window.__banners[n](); document.body.appendChild(c);
      if (c._labels) for (const [t, y] of c._labels) { const d = document.createElement('div'); d.textContent = t; d.style.cssText = 'position:absolute;left:0;width:1036px;text-align:right;top:' + (y * 4 + 34) + 'px;font:22px "Atkinson Hyperlegible Mono";color:#b9aa8f'; document.body.appendChild(d); }
      if (c._tag) c._tag.forEach((t, i) => { const d = document.createElement('div'); d.textContent = t; d.style.cssText = 'position:absolute;left:56px;top:' + (290 + i * 52) + 'px;' + (i ? 'font:22px "Atkinson Hyperlegible Mono";color:#857a6c' : 'font:italic 34px Spectral;color:#b9aa8f'); document.body.appendChild(d); });
    }, n);
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(OUT, n + '-1920x500.png'), clip: { x: 0, y: 0, width: 1920, height: 500 } });
    console.log('wrote ' + n);
  }
  await b.close();
})();
