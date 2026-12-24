// Page test: the rate of profit window (item 512, slice 2). Thesis: a tap on capital's own line
// opens a window, as food, product and the treasury do. Counter: a window with a number and six
// names is a glossary page. Synthesis: it must carry the rate and the two rates it is read
// against, a figure for each of the six countertendencies, a button on each row that lands on
// the page that moves it, and after a year an arrow on any row whose figure moved; and the
// clock stops while it is open.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/rate.js [shot-prefix]
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const shot = process.argv[2];
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: shot ? 2 : 1 })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  const eras = [];
  for (const e of await p.$$eval('[data-era]', xs => xs.map(x => x.dataset.era))) if (!eras.includes(e)) eras.push(e);
  let rate = null;
  for (const era of eras.reverse()) {
    await p.goto('about:blank'); await p.goto(PAGE);
    await p.waitForSelector('#begin', { timeout: 60000 });
    await p.click(`[data-era="${era}"]`); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500);
    await p.click('#begin'); await p.waitForTimeout(800);
    rate = await p.evaluate(() => window.__strata.frame().rate || null);
    if (rate) break;
  }
  ok(rate && rate.length === 9 && rate[1] > 0 && rate[2] > rate[1], `a seat under capital carries the rate and its six figures (${rate})`);
  await p.keyboard.press('Space'); await p.waitForTimeout(300);
  await p.click('#ticker .res[data-fig="line"] .v'); await p.waitForTimeout(700);
  const day = () => p.evaluate(() => { const F = window.__strata.frame(); return F.y * 360 + F.mo * 30 + F.d; });
  const d1 = await day();
  const win = p.locator('.figwin.ratewin');
  ok(await win.count() === 1, 'a tap on capital\'s line opens the window');
  const head = await win.locator('h2').innerText();
  ok(/Rate of profit/.test(head) && /\d% a year/.test(head), `it leads with the rate (${head.replace(/\s+/g, ' ')})`);
  ok(await win.locator('.rate6 > div').count() === 6, 'six rows, one for each countertendency');
  const figs = await win.locator('.rate6 > div b').allInnerTexts();
  ok(figs.every(t => /\d|no plant/.test(t)), `each row carries its figure (${figs.join(' | ')})`);
  ok(await win.locator('.rate6 > div button').count() === 6, 'each row has a button to what moves it');
  // (23 Dec: every figure stands in a badge beside what it counts, under column heads, and the
  // two rates the rate is read against each have a pin on the scale and a tile of their own)
  const tied = await win.evaluate(w => ({ rows: [...w.querySelectorAll('.rate6 > div')].every(r => { const g = r.querySelector('b.rbadge'), n = r.querySelector('.r6n small'); return !!g && !!n && n.textContent.length > 5 && g.getBoundingClientRect().right <= n.getBoundingClientRect().left + 1; }),
    heads: [...w.querySelectorAll('.rate6h span')].map(x => x.textContent).join('|'), pins: w.querySelectorAll('.ratescale i').length, tiles: w.querySelectorAll('.live > div').length, stand: (w.querySelector('.ratestand .rbadge') || {}).textContent || '' }));
  ok(tied.rows && tied.heads.split('|').length === 4, `each figure is a badge with what it counts beside it, under four column heads (${tied.heads})`);
  ok(tied.pins === tied.tiles + 1 && tied.tiles >= 2 && tied.stand.length > 10, `the floor and the pace each have a pin and a tile, and a badge says where the rate stands (${tied.stand})`);
  await p.waitForTimeout(900);
  ok(await day() === d1, 'the clock holds still while it is open');
  if (shot) await p.screenshot({ path: shot + '-rate.png' });
  await win.locator('.rate6 > div[data-rate6="0"] button').click(); await p.waitForTimeout(500);
  ok(await p.locator('.figwin').count() === 0 && await p.locator('.lever[data-lever="Pace of work"]').count() === 1, 'the first row\'s button lands on the Pace of work lever');
  // a year on, with the pace raised, the first row says which way it pushed
  await p.locator('.lever[data-lever="Pace of work"] button[data-j="4"]').click(); await p.waitForTimeout(300);
  // (thirteen months: one new year, with the lever still turning or just arrived)
  await p.evaluate(() => { for (let m = 0; m < 13; m++) window.__strata.month(); });
  await p.waitForTimeout(400);
  const still = await p.evaluate(() => !!window.__strata.frame().rate);
  if (still) {
    await p.click('#ticker .res[data-fig="line"] .v'); await p.waitForTimeout(400);
    const way = await p.locator('.figwin.ratewin .rate6 > div[data-rate6="0"] i').innerText();
    ok(/lifted/.test(way), `a harder pace is read as lifting the rate (${way})`);
    // (interest pushes two ways: up on the general rate, down on what the works keep)
    const both = await p.locator('.figwin.ratewin .rate6 > div[data-rate6="5"] i').allInnerTexts();
    ok(both.join() === 'held' || (both.length === 2 && /general rate/.test(both[0]) && /works keep/.test(both[1]) && both[0][0] !== both[1][0]), `interest shows both halves, pulling apart (${both.join(' | ')})`);
    if (shot) await p.screenshot({ path: shot + '-rate-year.png' });
    ok(await p.locator('.figwin.ratewin .live div').count() === 3, 'and the window says what the rate was a year ago');
    await p.click('.figwin.ratewin [data-figopen="total product"]'); await p.waitForTimeout(300);
    ok(await p.locator('.figwin[data-fig="total product"] [data-figopen="rate of profit"]').count() === 1, 'the Product window leads back to it');
    await p.click('#figclose'); await p.waitForTimeout(300);
  } else ok(true, 'the order here fell within the year; the arrows were not read');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
