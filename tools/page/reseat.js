// Page test, Raven's QA note of 5 Dec 6:36 PM PT: choosing a realm on the start card froze the
// page for about ten seconds, because each pick made the world and ran its history again.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/reseat.js
// Checks: another realm, by the arrows or on the map, is seated in well under a second and keeps
// the same world; a game begun after picking saves and loads back to the same history; another
// era or a new world shows a still card saying what is being made before the engine runs.
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo&bench';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
  const who = () => p.$eval('.pick .who b', x => x.textContent);
  const first = await who();
  // the arrows: time from the press to the card naming the next realm, measured in the page
  const pick = sel => p.evaluate(s => { const t0 = performance.now(); document.querySelector(s).click(); return performance.now() - t0; }, sel);
  const times = [];
  for (let k = 0; k < 4; k++) times.push(await pick('#nextpol'));
  const fourth = await who();
  check('the arrows seat another realm in well under a second (ms: ' + times.map(Math.round).join(', ') + ')', Math.max(...times) < 800 && fourth !== first, { times, first, fourth });
  const back = []; for (let k = 0; k < 4; k++) back.push(await pick('#prevpol'));
  check('and back round to the first', await who() === first, await who());
  // on the map: the seat of another realm, brought to the middle of the map and clicked there
  const other = await p.evaluate(() => { const F = __strata.frame(), mine = F.r[F.seat.region][1]; return F.r.findIndex(x => x[1] !== mine && x[0] !== 4); });
  await p.evaluate(i => STRATA_BENCH.look(STRATA_BENCH.capTile(i), 4), other); await p.waitForTimeout(300);
  // (the start card lies over part of the map, so the click is sent to the map itself)
  const ms = await p.evaluate(() => { const m = document.querySelector('#map'), r = m.getBoundingClientRect(), t0 = performance.now(); m.dispatchEvent(new MouseEvent('click', { clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, bubbles: true })); return Math.round(performance.now() - t0); });
  const now = await who();
  check('a realm clicked on the map is seated at once (' + ms + ' ms)', ms < 1500 && now !== first, { ms, now });
  await p.mouse.move(5, 5);
  // a game begun after a pick replays from its save code
  await pick('#nextpol'); const chosen = await who();
  await p.click('#begin'); await p.waitForTimeout(300);
  await p.click('#play'); await p.waitForTimeout(2500); await p.click('#play'); await p.waitForTimeout(300);
  await p.click('#savebtn'); await p.waitForTimeout(200);
  const code = await p.$eval('#savecode', t => t.value);
  await p.fill('#savecode', code); await p.click('#saveload'); await p.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 120000 }); await p.waitForTimeout(800);
  const msg = await p.$eval('#card', x => x.hidden ? '' : (document.querySelector('#savemsg') || {}).textContent || 'card open');
  check('a game begun as ' + chosen + ' loads back to the same history', msg === '', msg);
  // another era: the card says what is being made before the engine runs, and holds still
  await p.click('#menubtn').catch(() => {});
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
  const said = await p.evaluate(() => { document.querySelector('[data-era="160"]').click(); const m = document.querySelector('#card .making'); return m ? m.textContent : ''; });
  check('another era shows what is being made first', /Arriving in year 160/.test(said), said);
  await p.waitForSelector('#begin', { timeout: 60000 });
  const reseed = await p.evaluate(() => { document.querySelector('#reseed').click(); const m = document.querySelector('#card .making'); return m ? m.textContent : ''; });
  check('a new world shows what is being made first', /Making a new world/.test(reseed), reseed);
  await p.waitForSelector('#begin', { timeout: 60000 });
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
