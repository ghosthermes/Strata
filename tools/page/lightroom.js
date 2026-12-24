// Page test, item 859: on a projected map the light's canvas is not made again at each new size.
// It only grows, the pass draws into the part the box needs, and the projection takes that part
// alone. The picture on the screen is the same, pixel for pixel, as with a canvas fitted exactly;
// zooming back and forth over sizes already seen makes no new canvas; and on the flat map the
// canvas is fitted exactly, as it always was.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/lightroom.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  let failed = 0; const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) failed++; };
  await p.goto(PAGE + '?bench#world=1015&era=80'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.click('#begin'); await p.waitForTimeout(600);
  const B = (f, a) => p.evaluate(f, a);
  // (item 890: the light no longer uses this canvas on a projected map. It does behind the switch, and where the
  // card cannot make the pass in the projection's context, so the canvas is held to its rule there)
  await B(() => { const S = window.STRATA_BENCH; S.oldMap(true); S.projSet('globe'); S.skyStill(true); S.corona(0); S.projWait(0); });
  await p.waitForTimeout(1500);
  const shot = () => B(() => { const c = document.getElementById('proj'), t = document.createElement('canvas'); t.width = c.width; t.height = c.height; const x = t.getContext('2d'); x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, t.width, t.height).data; let h = 2166136261, lit = 0; for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619); if (i % 4 === 0 && d[i] > 40) lit++; } return { h: h >>> 0, lit }; });
  // (a new box is drawn over several frames, slowly where there is no graphics card: wait until the screen has stood the same for a second)
  const settle = async () => { await B(() => window.STRATA_BENCH.redraw()); let last = -1; for (let k = 0; k < 12; k++) { await p.waitForTimeout(1000); const s = await shot(); if (s.h === last && !(await B(() => window.STRATA_BENCH.proj().pend))) return; last = s.h; } };
  const zooms = [3, 9, 5, 12, 3];
  let same = 0, roomy = 0, drawn = 0;
  for (const z of zooms) {
    await B(z2 => window.STRATA_BENCH.look(window.STRATA_BENCH.seatTile(), z2), z); await settle();
    const room = await B(() => window.STRATA_BENCH.lightRoom()), a = await shot();
    if (room.canvas[0] > room.used[0] || room.canvas[1] > room.used[1]) roomy++;
    await B(() => window.STRATA_BENCH.lightExact(true)); await settle();
    const ex = await B(() => window.STRATA_BENCH.lightRoom()), e = await shot();
    await B(() => window.STRATA_BENCH.lightExact(false)); await settle();
    if (a.h === e.h && ex.canvas[0] === ex.used[0] && ex.canvas[1] === ex.used[1]) same++; else console.log('   zoom', z, JSON.stringify(room), JSON.stringify(ex), a.h, e.h);
    if (a.lit > 2000) drawn++;
  }
  check(drawn === zooms.length, `the globe is drawn at each zoom (${drawn} of ${zooms.length})`);
  check(same === zooms.length, `the screen is the same, pixel for pixel, as with a canvas fitted exactly (${same} of ${zooms.length} zooms)`);
  check(roomy >= 2, `the canvas stood larger than the box needed and only its part was taken (${roomy} zooms)`);
  // sizes already seen: zooming over them again makes no new canvas
  // (the comparison above left the canvas fitted to the last zoom: one pass to let it grow again, then count)
  for (const z of zooms) { await B(z2 => window.STRATA_BENCH.look(window.STRATA_BENCH.seatTile(), z2), z); await settle(); }
  const s0 = (await B(() => window.STRATA_BENCH.lightRoom())).sized;
  for (const z of zooms) { await B(z2 => window.STRATA_BENCH.look(window.STRATA_BENCH.seatTile(), z2), z); await settle(); }
  const s1 = (await B(() => window.STRATA_BENCH.lightRoom())).sized;
  check(s1 === s0, `zooming again over the same sizes makes no new canvas (${s1 - s0})`);
  // the flat map: fitted exactly
  await B(() => window.STRATA_BENCH.projSet('')); await settle();
  const flat = await B(() => { const r = window.STRATA_BENCH.lightRoom(), g = document.getElementById('glground'); return { r, shown: getComputedStyle(g).display !== 'none' }; });
  check(flat.r.canvas[0] === flat.r.used[0] && flat.r.canvas[1] === flat.r.used[1], `flat map: the canvas is fitted exactly (${flat.r.canvas.join('x')})`);
  check(errs.length === 0, 'no script error' + (errs.length ? ' ' + JSON.stringify(errs) : ''));
  await b.close(); console.log(failed ? `lightroom: ${failed} FAILED` : 'lightroom: all pass'); process.exit(failed ? 1 : 0);
})();
