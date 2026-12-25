// Page test: the sky behind the globe (item 745). Thesis: the sky does not depend on the game,
// so it is one plate drawn once for a world and a theme, and kept. Counter: a plate that is
// drawn again as the globe turns costs a frame for nothing, and a sky that moves by itself
// breaks the rule that an open page holds still. Synthesis: check the plate is drawn once and
// shows a picture outside the globe's disc, that turning the globe does not draw it again, that
// a new theme does, that the flat projections keep their plain ground, and that the one live
// touch, a falling star, comes and goes in under two seconds and never comes in calm motion.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/sky.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench#world=4242&era=80';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(800);
  const sky = () => p.evaluate(() => STRATA_BENCH.skyState());
  // tones in the corners of the drawn globe view, where only sky can be: the richest of the four, since which way the
  // globe faces follows the seat offered first, and one corner may look on a plain dark stretch
  const tones = () => p.evaluate(() => {
    const c = document.getElementById('proj'); let most = 0;
    for (const [cx, cy] of [[0, 0], [c.width - 120, 0], [0, c.height - 60], [c.width - 120, c.height - 60]]) {
      const g = document.createElement('canvas'); g.width = 120; g.height = 60; const x = g.getContext('2d'); x.drawImage(c, cx, cy, 120, 60, 0, 0, 120, 60);
      const d = x.getImageData(0, 0, 120, 60).data, s = new Set(); for (let i = 0; i < d.length; i += 4) s.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]);
      most = Math.max(most, s.size);
    }
    return most;
  });
  ok((await sky()).n === 0, 'no sky is drawn while the map lies flat');
  await p.evaluate(() => { STRATA_BENCH.skyStill(true); STRATA_BENCH.projSet('globe'); }); await p.waitForTimeout(1500);
  const box = await p.locator('#proj').boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  for (let k = 0; k < 14; k++) { await p.mouse.wheel(0, 300); await p.waitForTimeout(50); }
  await p.waitForTimeout(700);
  const a = await sky(), ta = await tones();
  ok(a.n === 1, `the plate is drawn once for the globe (${a.n})`);
  ok(ta > 40, `a corner outside the globe holds a picture (${ta} tones)`);
  const pj = await p.evaluate(() => STRATA_BENCH.proj());
  ok(pj.S < 0.4 * Math.min(box.width, box.height), `the globe draws back far enough to show its sky (radius ${Math.round(pj.S)} in a box ${Math.round(box.width)} by ${Math.round(box.height)})`);
  // turning the globe moves the sky and does not draw the plate again
  await p.mouse.down(); await p.mouse.move(box.x + box.width / 2 + 160, box.y + box.height / 2 + 30, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(500);
  const c = await sky();
  ok(c.n === 1 && c.frames > a.frames, `turning the globe keeps the one plate (${c.n} drawn, ${c.frames - a.frames} frames)`);
  // the falling star
  await p.evaluate(() => STRATA_BENCH.skyStill(false));
  const fell = await p.evaluate(() => STRATA_BENCH.skyFall()); await p.waitForTimeout(200);
  const d = await sky(); await p.waitForTimeout(2200); const e = await sky();
  ok(fell && d.falling && !e.falling, 'a star falls and is gone inside two and a half seconds');
  await p.evaluate(() => STRATA_BENCH.skyCalm(true)); await p.waitForTimeout(200);
  ok((await sky()).quiet, 'calm motion lets no star fall');
  // (item 748) the corona drifts in slow steps, and calm motion holds it: its clock reads nought
  const tm = await p.evaluate(() => STRATA_BENCH.skyState().tm);
  ok(tm === 0, `calm motion holds the corona still (its clock reads ${tm})`);
  await p.evaluate(() => STRATA_BENCH.skyCalm(false)); await p.waitForTimeout(700);
  const tm2 = await p.evaluate(() => STRATA_BENCH.skyState().tm);
  ok(tm2 > 0 && Math.abs(tm2 * 4 - Math.round(tm2 * 4)) < 1e-6, `out of calm it moves in quarter-second steps (${tm2})`);
  // the corona's setting: four choices on the View page, and the brightest lights far more of the sky than none
  const lit = () => p.evaluate(() => { const c = document.getElementById('proj'), g = document.createElement('canvas'); g.width = c.width; g.height = c.height; const x = g.getContext('2d'); x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, g.width, g.height).data; let n = 0; for (let i = 0; i < d.length; i += 16) n += d[i] + d[i + 1] + d[i + 2]; return n; });
  await p.evaluate(() => { STRATA_BENCH.skyStill(true); STRATA_BENCH.corona(0); }); await p.waitForTimeout(500); const l0 = await lit();
  await p.evaluate(() => STRATA_BENCH.corona(2)); await p.waitForTimeout(500); const l2 = await lit();
  await p.evaluate(() => STRATA_BENCH.corona(3)); await p.waitForTimeout(500); const l4 = await lit();
  ok(l2 > l0 * 1.002 && l4 > l2 * 1.01, `the corona grows with its setting (off ${l0}, as made ${l2}, blazing ${l4})`);
  // the aether (item 750): a fifth setting, and now and then a clump thrown off the ring
  await p.evaluate(() => STRATA_BENCH.corona(4)); await p.waitForTimeout(500); const l5 = await lit();
  ok(l5 > l2, 'the aether stands out further than the corona as made (' + l2 + ' -> ' + l5 + ')');
  // its plasma is a simulation on its own clock: it moves while it shows, a ripe arch tears free, calm holds it
  await p.evaluate(() => STRATA_BENCH.skyStill(false)); await p.waitForTimeout(300);
  const a1 = await p.evaluate(() => STRATA_BENCH.aether()); await p.waitForTimeout(700); const a2 = await p.evaluate(() => STRATA_BENCH.aether());
  ok(a2.t > a1.t + 0.2 && a2.pts.some((v, k) => Math.abs(v - a1.pts[k]) > 1e-5), 'the plasma moves by its own physics (' + a1.t.toFixed(2) + ' -> ' + a2.t.toFixed(2) + ' s)');
  ok(a2.pts.every(v => isFinite(v) && Math.abs(v) < 6), 'its points stay finite and near the globe');
  await p.evaluate(() => STRATA_BENCH.skyEject()); await p.waitForTimeout(600);
  const e1 = await p.evaluate(() => STRATA_BENCH.aether());
  ok(e1.flying > a2.flying && e1.torn > a2.torn, 'a ripe arch tears free as a ribbon');
  await p.evaluate(() => STRATA_BENCH.skyCalm(true)); await p.waitForTimeout(300);
  const c1 = await p.evaluate(() => STRATA_BENCH.aether().t); await p.waitForTimeout(600);
  ok((await p.evaluate(() => STRATA_BENCH.aether().t)) === c1, 'calm motion holds the plasma still');
  await p.evaluate(() => { STRATA_BENCH.skyCalm(false); STRATA_BENCH.corona(3); }); await p.waitForTimeout(300);
  const c2 = await p.evaluate(() => STRATA_BENCH.aether().t); await p.waitForTimeout(600);
  ok((await p.evaluate(() => STRATA_BENCH.aether().t)) === c2, 'the plasma is not worked while another corona shows');
  await p.evaluate(() => { STRATA_BENCH.corona(2); STRATA_BENCH.skyStill(false); });
  // a new theme draws the plate again, in its inks
  const th = await p.evaluate(() => { const t = strataIcons.themes(); return Array.isArray(t) ? t : Object.keys(t); });
  await p.evaluate(n => strataIcons.theme(n), th.find(n => n !== 'Pigment') || th[1]); await p.waitForTimeout(700);
  await p.mouse.move(box.x + box.width / 2 + 5, box.y + box.height / 2); await p.waitForTimeout(500);
  const f = await sky();
  ok(f.n === 2, `a new theme draws the plate again (${f.n})`);
  // the flat projections keep their plain ground
  await p.evaluate(() => STRATA_BENCH.projSet('plain')); await p.waitForTimeout(1200);
  const g = await sky();
  ok(g.quiet, 'no star falls over a flat projection');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
