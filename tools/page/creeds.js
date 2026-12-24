// Page test: a creed's own words (item 358). Thesis: every movement speaks one line in its
// creed's voice, on its card and on the map's hover. Counter: a line that is not the creed's own
// words, or that is missing where a movement stands, says nothing true. Synthesis: read the
// engine's causes, then check each movement card in the realm carries its creed's line from
// creeds.txt, and the map's hover for a region with movements carries the strongest two.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/creeds.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench&turbo';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('[data-era="160"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.click('#begin'); await p.waitForTimeout(400);
  await p.click('#play'); await p.waitForTimeout(4000); await p.click('#play'); await p.waitForTimeout(300);
  for (let i = 0; i < 4 && !(await p.$eval('#card', c => c.hidden)); i++) { const go = await p.$('#card #goon'); if (go) await go.click().catch(() => {}); else await p.keyboard.press('Escape'); await p.waitForTimeout(200); }
  const words = await p.evaluate(() => STRATA_BENCH.creedw());
  const cz = await p.evaluate(() => __strata.frame().cz);
  ok(words.length >= 4 && words.every(w => w.length > 10), `the page holds each creed's words (${words.length} creeds)`);
  ok(cz.length > 0 && cz.every(c => c.length === 7 && c[6] >= 0 && c[6] < words.length), `every movement carries its creed (${cz.length} movements)`);
  // the map's hover: the strongest two in a region, each in its creed's words (but the Home Goods,
  // whose tariff the small owners' creed speaks against, by name: item 1029)
  const regs = [...new Set(cz.map(c => c[0]))];
  const hov = await p.evaluate(rs => rs.map(r => STRATA_BENCH.causeWords(r)), regs);
  ok(regs.every((r, k) => { const mine = cz.filter(c => c[0] === r).sort((a, b) => b[4] - a[4]).slice(0, 2), n = (hov[k].match(/creedq/g) || []).length; return n === mine.length && mine.every(c => c[1] === 3 && c[6] === 1 ? hov[k].includes('The Home Goods movement') : hov[k].includes(words[c[6]].replace(/&/g, '&amp;'))); }), `the map's hover names what each region's strongest movements say (${regs.length} regions)`);
  // the movement cards in the realm: each carries one line of its creed's words
  // (a creed abroad is quoted on its first card only)
  await p.evaluate(() => strataPanel.open('realm')); await p.waitForTimeout(200);
  const sub = await p.evaluate(() => { strataPanel.open('realm', 'causes'); return strataPanel.at() === 'realm:causes'; });
  if (sub) {
    await p.waitForTimeout(300);
    const cards = await p.$$eval('#pane-realm .cause', xs => xs.map(x => { if (x.classList.contains('abroad') && !x.querySelector('.creedq')) return 'told above'; const q = x.querySelector('.creedq'); return q ? q.textContent : /Home Goods/.test(x.querySelector('.wh').textContent) ? 'home goods' : ''; }));
    const low = s => s.toLowerCase();
    ok(cards.length === 0 || cards.every(t => t === 'home goods' || t === 'told above' || t && words.some(w => low(t).includes(low(w)))), `each movement card speaks one line of its creed (${cards.length} cards)`);
    if (cards.length) console.log('note ' + cards[0]);
  } else console.log('note no movements page in this realm');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
