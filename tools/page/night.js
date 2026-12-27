// Page test: day and night on the map (M8 slice 4, item 397). Thesis: the sun turns only while the
// clock runs and holds on pause, and the dark side shows lights where people live. Counter: a turn
// bound to the calendar would race at speed 5, a turn on a timer would move while paused (Raven,
// 4 Dec: "daynight cycles when game play is pressed, and paused on pause"), and a dark map is hard
// to read for some, so it must turn off. Synthesis: play a few seconds and read how far the sun
// moved, wait paused and check it did not, check the map darkens where it is night, and switch
// the setting off.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/night.js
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
  await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('#begin'); await p.waitForTimeout(600);
  const night = () => p.evaluate(() => STRATA_BENCH.night());
  const n0 = await night();
  ok(n0.on && n0.built > 0 && n0.dayMin === 4, `the night is drawn on a new game, a day every 4 minutes (${JSON.stringify(n0)})`);
  // noon over the seat when the game begins; half a day on, the same view is night, with lights
  const shot = async () => (await p.$('#map')).screenshot().then(() => p.evaluate(() => {
    // the light in a patch at the middle of the view, where the seat is (a view near a pole
    // holds copies of far parts of the world, by day while the seat is in the night)
    // (the dark is laid by the light pass over the ground where the browser has WebGL, item 681,
    // so the two canvases are read as the page shows them, one over the other; and the patch is
    // the middle third of the view, wider than the pool of lamplight the seat's town stands in)
    const c = document.getElementById('shade'), gl = document.getElementById('glground'), t = document.createElement('canvas'); t.width = 96; t.height = 64;
    const g = t.getContext('2d'); g.drawImage(c, c.width / 3, c.height / 3, c.width / 3, c.height / 3, 0, 0, 96, 64);
    if (gl && gl.style.display !== 'none' && gl.width > 1) g.drawImage(gl, gl.width / 3, gl.height / 3, gl.width / 3, gl.height / 3, 0, 0, 96, 64);
    const d = g.getImageData(0, 0, 96, 64).data;
    let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
    return s;
  }));
  const day = await shot();
  await p.evaluate(ph => STRATA_BENCH.nightTo(ph), (n0.phase + 0.5) % 1); await p.waitForTimeout(300);
  const dark = await shot(), n1 = await night();
  // (but a seat near a pole in its summer has no night to show: the midnight sun)
  ok(n0.mid === 0 && (n1.mid >= 96 && dark < day * 0.8 || Math.abs(n1.midLat) > 60), `noon over the view when the game begins, and half a day on it is night there (the dark laid at ${n0.mid}, then ${n1.mid} of 255; the middle of the view at ${Math.round(dark / day * 100)}% of noon's light, latitude ${n1.midLat})`);
  ok(n1.lit > 0, `lights on the dark side where people live (${n1.lit} lit, ${n1.seats} seats)`);
  // lamplight round the towns of the dark side (item 681), and the lantern under the pointer
  // (item 680): painted when the pointer moves and not while it rests, and off when set off
  ok(n1.pools > 0, `lamplight pools round the towns and works of the dark side (${n1.pools})`);
  const box = await (await p.$('#map')).boundingBox(), lan = () => p.evaluate(() => STRATA_BENCH.lantern());
  await p.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.4); await p.mouse.move(box.x + box.width * 0.42, box.y + box.height * 0.42); await p.waitForTimeout(200);
  const l1 = await lan(); await p.waitForTimeout(600); const l2 = await lan();
  ok(l1.at && l1.painted > 0 && l2.painted === l1.painted, `the lantern follows the pointer over the map and holds still when it rests (painted ${l1.painted} times, then ${l2.painted})`);
  await p.evaluate(() => STRATA_BENCH.lanternSet(0)); await p.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5); await p.waitForTimeout(200);
  const l3 = await lan(); ok(!l3.at && l3.painted === l2.painted, 'set off in View, the lantern is gone');
  await p.evaluate(() => STRATA_BENCH.lanternSet(1));
  // the sun moves while the clock runs, by the time played, whatever the speed
  await p.click('#play'); await p.waitForTimeout(3000); await p.click('#play');
  const a = await night(); await p.waitForTimeout(1500); const c = await night();
  const moved = ((a.phase - n1.phase) + 1) % 1, want = 3 / 240;
  ok(moved > want * 0.6 && moved < want * 1.6, `three seconds of play turn the sun about 3/240 of a day (${moved.toFixed(4)})`);
  ok(c.phase === a.phase && c.built === a.built, 'paused, the sun holds and nothing is drawn again');
  // the setting turns it off
  await p.click('#menubtn'); await p.click('#m-view'); await p.waitForTimeout(200);
  const has = await p.$('#m-day');
  ok(!!has, 'the View card offers day and night');
  if (has) {
    await p.selectOption('#m-day', '0'); await p.waitForTimeout(200);
    ok(!(await night()).on, 'set off, the night is gone');
    const kept = await p.evaluate(() => JSON.parse(localStorage.getItem('strata-game') || '{}').day);
    ok(kept === 0, 'and the setting is kept');
    await p.selectOption('#m-day', '4');
  }
  // items 743 and 744: out on the land a mine or a fuel works is drawn a step smaller than a
  // town's blocks, and the works' pictures carry a lamp by night
  const wp = await p.evaluate(async () => { STRATA_BENCH.look(STRATA_BENCH.seatTile(), 7); await new Promise(r => setTimeout(r, 500)); return STRATA_BENCH.worksPx(); });
  ok(wp && wp[0] >= 2 && wp[1] === wp[0] - 1, `a works on the land is drawn a step smaller than a town's blocks (${wp})`);
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
