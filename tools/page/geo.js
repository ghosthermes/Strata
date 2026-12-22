// Page test: named geography (item 492). Thesis: the map letters its seas, ranges, rivers and
// lakes. Counter: lettering that crowds the realms' names, or changes from one opening of a
// world to the next, is worse than none. Synthesis: the names come with the world and are the
// same when the same world is opened again; some are lettered on the whole map and more when
// zoomed in; and View puts them away.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/geo.js [shot.png]
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench#world=77&era=160';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const open = async () => {
    const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: process.argv[2] ? 2 : 1 })).newPage();
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 }); await p.waitForTimeout(1200);
    return [p, errs];
  };
  const [p, errs] = await open();
  const g = await p.evaluate(() => window.STRATA_BENCH.geo());
  const all = g.geo ? [...g.geo.seas, ...g.geo.ranges, ...g.geo.rivers, ...g.geo.lakes] : [];
  ok(!!g.geo && g.geo.seas.length >= 2 && g.geo.ranges.length >= 1 && g.geo.rivers.length >= 1, `the world comes with ${g.geo && g.geo.seas.length} seas, ${g.geo && g.geo.ranges.length} ranges, ${g.geo && g.geo.rivers.length} rivers, ${g.geo && g.geo.lakes.length} lakes`);
  ok(new Set(all.map(r => r[2])).size === all.length && all.every(r => /^[A-Z][a-z'-]+$/.test(r[2])), 'every name is a word of its own: ' + all.slice(0, 5).map(r => r[2]).join(', '));
  await p.click('#begin'); await p.waitForTimeout(1200);
  await p.click('[data-z="0"]'); await p.waitForTimeout(1200);
  const far = await p.evaluate(() => window.STRATA_BENCH.geo().drawn);
  ok(far >= 2, `the whole map letters its seas (${far} names stand)`);
  await p.evaluate(() => strataPanel.close()); await p.waitForTimeout(300);   // (item 550) the pointer below is on the map once the page is shut
  await p.click('[data-z="1"]').catch(() => {}); 
  for (let k = 0; k < 4; k++) { await p.mouse.move(450, 480); await p.mouse.wheel(0, -400); await p.waitForTimeout(250); }
  await p.waitForTimeout(800);
  const nearer = await p.evaluate(() => window.STRATA_BENCH.geo());
  ok(nearer.zoom >= 1.7, `zoomed in (${nearer.zoom.toFixed(1)})`);
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] });
  // View puts them away, and brings them back
  await p.click('#menubtn, [data-menu], button:has-text("Menu")'); await p.waitForTimeout(300);
  await p.click('#m-view'); await p.waitForTimeout(300);
  await p.click('[data-vw="geo"][data-v="0"]'); await p.waitForTimeout(500);
  const off = await p.evaluate(() => window.STRATA_BENCH.geo().drawn);
  ok(off === 0, 'View: "Realms only" letters no geography');
  await p.click('[data-vw="geo"][data-v="1"]'); await p.waitForTimeout(500);
  await p.click('#vw-back'); await p.waitForTimeout(300);
  await p.click('[data-z="0"]'); await p.waitForTimeout(1000);
  ok(await p.evaluate(() => window.STRATA_BENCH.geo().drawn) >= 2, 'and brings it back');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  // the same world, opened again, carries the same names
  const [p2] = await open();
  const g2 = await p2.evaluate(() => window.STRATA_BENCH.geo());
  ok(JSON.stringify(g2.geo) === JSON.stringify(g.geo), 'the same world opened again carries the same names');
  await b.close();
  process.exit(failed ? 1 : 0);
})();
