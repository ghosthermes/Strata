// Item 1005: want held at 80% or more for years wears out what holds an order up, and the page
// counts the years beside the rupture risk. A council seat with Plan investment at its top is
// played by the month; the badge must say what the frame says, before the order is worn and after.
//   node tools/page/longwant.js [shot.png]
const { chromium } = require('playwright');
const path = require('path');
const BASE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench#world=1&era=160';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const errs = []; let p;
  // (each seat in a browser of its own: once twenty years are played there is a save, and the page opens on its menu)
  const open = async at => { if (p) await p.context().close(); p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: process.argv[2] ? 2 : 1 }); p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE + at); await p.waitForSelector('#begin', { timeout: 60000 }); await p.click('#begin'); await p.waitForTimeout(800); };
  await open('');
  const seats = await p.evaluate(() => { const F = window.__strata.frame(); return F.r.map((r, i) => [i, r[0], r[2]]).filter(r => r[1] === 2).sort((a, b) => b[2] - a[2]).map(r => r[0]).slice(0, 8); });
  const risk = () => p.evaluate(() => { const F = window.__strata.frame(), c = (F.risks || []).find(x => x[0] === F.seat.region); return { mode: F.seat.mode, long: c && c[12] }; });
  const badge = () => p.evaluate(() => { strataPanel.open('realm'); const e = [...document.querySelectorAll('#pane-realm .risk .rbadge')].find(x => /want at 80%/.test(x.innerText)); return e ? e.innerText.replace(/\s+/g, ' ') : null; });
  let borne = null, worn = null;
  for (const i of seats) {
    await open('&seat=' + i);
    if ((await risk()).mode !== 2) continue;
    if (!borne) ok(await badge() === null, 'no years of want at the start, so nothing is said');
    for (let y = 0; y < 20 && !worn; y++) {
      await p.evaluate(() => {
        const c = document.querySelector('#card'); if (c && !c.hidden) c.hidden = true;
        strataPanel.open('realm'); const s = [...document.querySelectorAll('[data-lever="Plan investment"] [data-j]')].filter(x => !x.disabled).pop(); if (s) s.click();
        for (let m = 0; m < 12; m++) window.__strata.month();
      });
      const r = await risk(); if (r.mode !== 2) break;
      const [years, given, off] = r.long, says = await badge();
      if (years >= 2 && off === 0 && !borne) borne = { years, given, says };
      if (off > 0) worn = { years, given, off, says };
    }
    if (borne && worn) break;
  }
  ok(borne && borne.says === 'want at 80%: ' + borne.years + ' years', 'the first years are counted: ' + JSON.stringify(borne));
  ok(worn && worn.years > worn.given && worn.says === 'want at 80%: ' + worn.years + " years, your hold on power −" + Math.round(worn.off * 100) + '%', 'past what is borne, the hold lost is shown: ' + JSON.stringify(worn));
  const text = await p.evaluate(() => { const d = document.querySelector('#pane-realm .risk .rread'); d.open = true; return d.innerText; });
  ok(/weakened your hold on power by \d+%/.test(text), 'the reading says what the years do');
  if (process.argv[2]) await p.locator('#pane-realm .risk').first().screenshot({ path: process.argv[2] });
  ok(!errs.length, 'no script errors ' + errs.join(' | '));
  await b.close(); process.exit(fails ? 1 : 0);
})();
