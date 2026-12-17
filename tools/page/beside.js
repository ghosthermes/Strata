// Page test: a neighbour weighed against your pick (item 493). Thesis: before a game, the realm
// under the pointer is set beside the one picked, in the map's own hover. Counter: a table on
// every hover is noise. Synthesis: it stands only before a game and only over another realm;
// over the picked realm, and once play begins, the hover is as it was. Its figures are the
// frame's own.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/beside.js [shot.png]
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench#world=77&era=160';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: process.argv[2] ? 2 : 1 })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 }); await p.waitForTimeout(1500);
  const tip = () => p.evaluate(() => { const t = document.querySelector('#maptip'); if (t.hidden) return null; const tb = t.querySelector('table.beside'); return { realm: t.querySelector('span') ? t.querySelector('span').textContent : '', rows: tb ? [...tb.querySelectorAll('tr')].slice(1).map(r => [...r.children].map(c => c.textContent)) : null }; });
  const box = await p.locator('#map').boundingBox();
  let other = null, own = null;
  for (let y = box.y + 40; y < box.y + box.height - 20 && !(other && own); y += 36) for (let x = box.x + 20; x < box.x + box.width - 20 && !(other && own); x += 36) {
    await p.mouse.move(x, y); await p.waitForTimeout(25);
    const t = await tip(); if (!t) continue;
    if (t.rows && !other) other = [x, y, t]; if (!t.rows && !own) own = [x, y, t];
  }
  ok(!!other, 'over another realm the hover sets it beside the pick');
  if (other) {
    const t = other[2], want = await p.evaluate(nm => { const F = window.__strata.frame(), sum = pp => { const ix = F.r.filter(r => r[1] === pp); return [ix.length, ix.reduce((a, r) => a + r[2], 0)]; }; /* (two realms may share a name, and a fallen one keeps its own: every standing realm the card's name fits) */ const qs = F.pn.map((n, k) => nm.includes(n) && sum(k)[0] > 0 ? k : -1).filter(k => k >= 0); return { all: qs.map(sum), mine: sum(F.seat.polity) }; }, t.realm);
    const num = s => +String(s).replace(/[^0-9.]/g, '');
    ok(t.rows.length === 5 && t.rows.map(r => r[0]).join() === 'regions,people,tools a head,hunger,unrest', 'five rows: regions, people, tools a head, hunger, unrest');
    ok(want.all.some(th => num(t.rows[0][1]) === th[0] && Math.abs(num(t.rows[1][1]) - th[1]) <= 1) && num(t.rows[0][2]) === want.mine[0] && Math.abs(num(t.rows[1][2]) - want.mine[1]) <= 1, `its figures are the frame's own (${t.rows[0][1]} against ${t.rows[0][2]} regions, ${t.rows[1][1]} against ${t.rows[1][2]} people)`);
    if (process.argv[2]) { await p.mouse.move(other[0], other[1]); await p.waitForTimeout(100); await p.screenshot({ path: process.argv[2] }); }
  }
  ok(!!own, 'over the picked realm the hover is as it was');
  await p.click('#begin'); await p.waitForTimeout(1000);
  let inPlay = 0;
  for (let k = 0; k < 40; k++) { await p.mouse.move(box.x + 30 + k * 20, box.y + 200 + (k % 5) * 60); await p.waitForTimeout(20); const t = await tip(); if (t && t.rows) inPlay++; }
  ok(inPlay === 0, 'once play begins no hover carries the table');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
