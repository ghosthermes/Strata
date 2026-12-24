// Page test, item 994: a graphics card that lets go of the page (a laptop waking, a driver updating) does not leave the map black.
// Found 24 Dec 2026: the globe stayed black until the page was loaded again, and the flat map lost its light.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/cardback.js [page.html]
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(process.argv[2] || path.resolve(__dirname, '../../out/game/strata.html'));
let failed = 0;
const check = (n, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  got ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  // every drawing surface on the card is kept, so the test can take it away; `refuse` stands for a card that never answers again
  await p.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext; window.CARDS = []; window.refuse = false;
    HTMLCanvasElement.prototype.getContext = function (t, ...a) {
      if (/webgl/.test(t) && window.refuse) return null;
      const g = get.call(this, t, ...a); if (g && /webgl/.test(t) && !CARDS.some(c => c.g === g)) CARDS.push({ g, x: g.getExtension('WEBGL_lose_context') }); return g;
    };
    window.letGo = () => { for (const c of CARDS) if (!c.g.isContextLost()) c.x.loseContext(); };
  });
  // how many of a surface's points, on a grid of 400, are drawn and not near black
  const lit = id => p.evaluate(id => {
    const c = document.getElementById(id); if (!c) return -1; const o = document.createElement('canvas'); o.width = o.height = 20; const x = o.getContext('2d'); x.drawImage(c, 0, 0, 20, 20);
    const d = x.getImageData(0, 0, 20, 20).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 8 && (id !== 'proj' || d[i] + d[i + 1] + d[i + 2] > 90)) n++; return n;
  }, id);
  const back = n => p.waitForFunction(n => { const c = STRATA_BENCH.card(); return c.back >= n && !c.asking; }, n, { timeout: 60000 }).then(() => p.waitForTimeout(2500));
  const same = (a, z) => a > 40 && Math.abs(a - z) <= Math.max(20, a * 0.15);

  await p.goto(PAGE + '?bench&noahead#world=6963&era=80'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500);
  const plate = await lit('glground'); await p.evaluate(() => letGo()); await back(1);
  check('the map before a game is drawn again after the card let go', same(plate, await lit('glground')), [plate, await lit('glground')]);

  await p.click('#begin'); await p.evaluate(() => { document.getElementById('card').hidden = true; }); await p.waitForTimeout(2500);
  const flat = await lit('glground'); await p.evaluate(() => letGo()); await back(2);
  check('the flat map has its light again, with the clock stopped', same(flat, await lit('glground')), [flat, await lit('glground')]);

  await p.evaluate(() => STRATA_BENCH.projSet('globe')); await p.waitForTimeout(3000);
  const globe = await lit('proj'); await p.evaluate(() => letGo()); await back(3);
  check('the globe is drawn again, with the clock stopped', same(globe, await lit('proj')), [globe, await lit('proj')]);
  // (items 892 to 894: the ground's squares, the towns, marks and movers and the borders are held by the card, and must be sent to the new one)
  await p.evaluate(() => { const S = STRATA_BENCH; S.skyStill(true); S.corona(0); S.look(S.seatTile(), 9); }); await p.waitForTimeout(1000);
  // (a slow machine draws a new view over many frames: wait until nothing is owed)
  const rested = async () => { for (let k = 0, n = 0; k < 200 && n < 3; k++) { n = await p.evaluate(() => STRATA_BENCH.idle()) ? n + 1 : 0; await p.waitForTimeout(200); } }; await rested();
  await p.evaluate(() => { window.pic = () => { const c = document.getElementById('proj'), o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const x = o.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0); return x.getImageData(0, 0, o.width, o.height).data; }; window.was = pic(); letGo(); });
  await back(4); await rested();
  const near = await p.evaluate(() => { const z = pic(); let n = 0; for (let i = 0; i < z.length; i += 4) if (Math.max(Math.abs(z[i] - was[i]), Math.abs(z[i + 1] - was[i + 1]), Math.abs(z[i + 2] - was[i + 2])) > 12) n++; return [n, z.length / 4, STRATA_BENCH.stamps(1).n, STRATA_BENCH.squares().on]; });
  check('close in, the ground, towns, marks and borders are the picture they were', near[0] < near[1] / 100 && near[2] > 0 && near[3], near);
  check('each surface stands on the page once', await p.evaluate(() => document.querySelectorAll('#proj').length === 1 && document.querySelectorAll('#glground').length === 1));

  await p.evaluate(() => { window.refuse = true; letGo(); }); await back(5);
  const plain = await p.evaluate(() => ({ on: STRATA_BENCH.proj().on, proj: document.querySelectorAll('#proj').length })), ground = await lit('shade');
  check('a card that never answers leaves the flat map standing', !plain.on && plain.proj === 0 && ground > 300, [plain, ground]);
  const y = await p.$eval('#year', e => e.textContent); await p.evaluate(() => { document.getElementById('card').hidden = true; __strata.month(); });
  check('and the game plays on', y !== await p.$eval('#year', e => e.textContent) && errs.length === 0, errs);
  await b.close(); console.log(failed ? failed + ' failed' : 'all pass'); process.exit(failed ? 1 : 0);
})();
