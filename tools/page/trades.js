// Page test: trades and their tempers, slice T1 (item 474). Thesis: every building names the
// trade it hires, and the region's Buildings page leads its "who works how" with the four
// tempers. Counter: a name or a figure the engine does not hold would teach the player a trade
// that is not there. Synthesis: each row's trade is one of trades.txt's names for its good, the
// four badges are figures from 0 to 100, and nothing errs.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/trades.js
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';
const NAMES = fs.readFileSync(path.resolve(__dirname, '../../crates/sim/data/trades.txt'), 'utf8').split('\n').filter(l => /^name = /.test(l)).map(l => l.slice(7).trim());

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('[data-era="160"]'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.click('#begin'); await p.waitForTimeout(800);
  await p.evaluate(() => strataPanel.open('region')); await p.waitForTimeout(250);
  const sub = await p.$('#pane-region [data-sub="buildings"]');
  if (sub) { await sub.click(); await p.waitForTimeout(300); }
  const rows = await p.$$eval('#pane-region details.work summary small .tth', xs => xs.filter(x => x.offsetParent).map(x => x.textContent));
  const named = rows.filter(t => NAMES.includes(t));
  ok(named.length === 8, `each of the eight buildings names its trade (${named.join(', ')})`);
  const badges = await p.$$eval('#pane-region .badges .badge', xs => xs.filter(x => x.offsetParent).map(x => x.textContent));
  const tempers = ['gather', 'danger', 'skill', 'hold'].map(k => badges.find(t => t.startsWith(k + ' ')));
  ok(tempers.every(t => t && +t.split(' ')[1] >= 0 && +t.split(' ')[1] <= 100), `the region's four tempers lead who works how (${tempers.join(' · ')})`);
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
