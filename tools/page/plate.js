// Page test: the plate before a game (item 686). Thesis: the map on "Choose who you play" is a
// still, so it is one sheet drawn from what the world keeps, and drawn again only when the view,
// the pick or the pointer's realm changes. Counter: a still that no longer answers the pointer
// or the arrows is a picture, not a picker. Synthesis: check it is on, that it holds still at
// rest and under a pointer moving inside one realm, that a new realm under the pointer and a new
// pick each paint it once, that no ground squares are made for it, and that the living map and
// its light come back when the game begins.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/plate.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 }); await p.waitForTimeout(800);
  const plate = () => p.evaluate(() => STRATA_BENCH.plate()), view = () => p.evaluate(() => STRATA_BENCH.view());
  const a = await plate(), v = await view();
  ok(a.on && a.painted >= 1, `the plate is drawn before a game (painted ${a.painted})`);
  ok(v.built === 0, `no ground squares are made for it (${v.built})`);
  // the sheet shows land and sea in different tones, and is not blank
  const tones = await p.evaluate(() => { const c = document.getElementById('glground'), g = document.createElement('canvas'); g.width = 64; g.height = 64; const x = g.getContext('2d'); x.drawImage(c, 0, 0, 64, 64); const d = x.getImageData(0, 0, 64, 64).data, s = new Set(); for (let i = 0; i < d.length; i += 4) s.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); return s.size; });
  ok(tones > 12, `the sheet holds a picture (${tones} tones in a 64 by 64 reading)`);
  // the boil: a few paintings a second and no more; stilled, none at all
  await p.waitForTimeout(4200);
  const boiled = (await plate()).painted - a.painted;
  ok(boiled >= 1 && boiled <= 4, `the sheet boils slowly (${boiled} paintings in four seconds)`);
  // under a moving view it does not boil: every painting while the view moves is the move's own
  const m0 = (await plate()).painted; let moves = 0;
  for (let k = 0; k < 8; k++) { await p.evaluate(k => { const v = STRATA_BENCH.view(); STRATA_BENCH.look(STRATA_BENCH.seatTile() + k, v.zoom); }, k); moves++; await p.waitForTimeout(250); }
  const m1 = (await plate()).painted;
  ok(m1 - m0 <= moves, `nothing boils while the view moves (${m1 - m0} paintings for ${moves} moves)`);
  // seen from far off it holds still
  await p.evaluate(() => STRATA_BENCH.look(STRATA_BENCH.seatTile(), 1)); await p.waitForTimeout(600);
  const f0 = (await plate()).painted; await p.waitForTimeout(3200);
  ok((await plate()).painted === f0, 'seen from far off the sheet holds still');
  await p.evaluate(() => STRATA_BENCH.look(STRATA_BENCH.seatTile(), 2.7)); await p.waitForTimeout(400);
  await p.evaluate(() => STRATA_BENCH.plateStill(true)); await p.waitForTimeout(500);
  const st = (await plate()).painted; await p.waitForTimeout(1200);
  ok((await plate()).painted === st, 'stilled, nothing is painted again at rest');
  const chr = await p.evaluate(() => STRATA_BENCH.plateChar());
  ok(chr.length > 3 && new Set(chr.map(c => c.slice(1).map(v => v.toFixed(2)).join())).size > 3, `each realm is painted by its own figures (${chr.length} realms)`);
  // the pointer: still inside one realm, then on to others
  const box = await p.$eval('#map', m => { const r = m.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
  const seat = await p.evaluate(() => { const t = STRATA_BENCH.seatTile(), v = STRATA_BENCH.view(); return [v.ox + ((t % v.W) + 0.5) * v.cw, v.oy + (Math.floor(t / v.W) + 0.5) * v.cw]; });
  await p.mouse.move(box[0] + seat[0], box[1] + seat[1]); await p.waitForTimeout(200);
  const h0 = await plate();
  ok(h0.hover >= 0, `the realm under the pointer is told to the plate (${h0.hover})`);
  await p.mouse.move(box[0] + seat[0] + 3, box[1] + seat[1] + 2); await p.waitForTimeout(200);
  ok((await plate()).painted === h0.painted, 'a pointer moving inside one realm paints nothing');
  let seen = new Set([h0.hover]), n = h0.painted;
  for (let k = 0; k < 40 && seen.size < 3; k++) { await p.mouse.move(box[0] + box[2] * (0.05 + 0.022 * k), box[1] + box[3] * (0.2 + 0.015 * k)); await p.waitForTimeout(60); seen.add((await plate()).hover); }
  const h1 = await plate();
  ok(seen.size >= 2 && h1.painted > n, `another realm under the pointer lights it (${[...seen].join(', ')}; painted ${n} to ${h1.painted})`);
  await p.mouse.move(2, 2); await p.waitForTimeout(200);
  // the pick
  const n1 = (await plate()).painted;
  await p.keyboard.press('ArrowRight').catch(() => {});
  const next = await p.$('.card.start .pinned button:last-of-type, #seat-next, [data-seat="1"]');
  if (next) await next.click(); await p.waitForTimeout(400);
  const n2 = (await plate()).painted;
  ok(n2 > n1 && n2 - n1 <= 3, `a new pick paints the sheet again, and not many times (${n2 - n1})`);
  // the game begins: the living map and its light
  await p.click('#begin'); await p.waitForTimeout(900);
  const g = await plate(), vg = await view(), sea = await p.evaluate(() => STRATA_BENCH.sea());
  ok(!g.on && vg.built > 0 && sea.ok, `in a game the living ground is back (plate ${g.on}, squares ${vg.built})`);
  await p.evaluate(() => STRATA_BENCH.plateStill(false)); await p.waitForTimeout(900);
  ok((await plate()).painted === g.painted, 'and the plate is painted no more');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
