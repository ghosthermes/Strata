// Page test, items 534 and 535, on a game a player sent from itch.io (0.151.0, world 7060): a
// realm that gave in and took the player's order, with no land moving. The card and the play log
// said "No land changed hands, Signed at the table"; and the year's card set the last reading of
// a year against the first of the next, so the product read the same on both sides.
// Checks: the war's card says Won and that their will gave out, and lists the terms; a year's
// card opens on the figures the year before closed on, and its product moves.
//   node tools/page/warend.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '#world=7060&era=160' + require('./recorded-balance.js');
const RUN = require('./warend-run.json');
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin'); await p.waitForTimeout(300);
  await p.click('#begin'); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('#card').hidden = true; });
  await p.click('#savebtn'); await p.waitForTimeout(200);
  await p.fill('#savecode', RUN.code); await p.click('#saveload');
  await p.waitForFunction(() => /^Y 168/.test(document.querySelector('#year').innerText), null, { timeout: 60000 });
  await p.evaluate(() => { document.querySelector('#card').hidden = true; document.querySelector('#speed [data-s="5"]').click(); });
  const years = []; let war = '';
  for (let k = 0; k < 600 && !war; k++) {
    const st = await p.evaluate(() => {
      const c = document.querySelector('#card'), l = document.querySelector('#lvup');
      const rows = l && !l.hidden ? [...l.querySelectorAll('.row')].map(r => [...r.children].map(x => x.textContent)) : null;
      return { card: c.hidden ? '' : c.innerText, plate: rows ? l.querySelector('.plate').textContent : '', rows, run: document.querySelector('#clock').dataset.run };
    });
    if (st.rows && !years.some(y => y.plate === st.plate)) years.push({ plate: st.plate, rows: st.rows });
    if (/Peace with the/.test(st.card)) { war = st.card; break; }
    if (st.card) await p.evaluate(() => { const c = document.querySelector('#card'); const o = c.querySelector('[data-opt]:not([disabled])') || c.querySelector('button'); if (o) o.click(); c.hidden = true; });
    if (st.run !== '1') await p.click('#play').catch(() => {});
    await p.waitForTimeout(250);
  }
  check('the war ends on its card', /Peace with the Combine Joxqu/.test(war), war.slice(0, 200));
  check('a realm that gave in is a war won, and the card says how', /\nWon\n/.test(war) && /Their will to fight gave out/.test(war) && !/No land changed hands|Signed at the table/.test(war), war.slice(0, 300));
  check('and the terms it took are listed', /must live under communal relations/.test(war) && /pays the Free Commune Sumair/.test(war), war.slice(0, 900));
  const row = (y, name) => (y.rows.find(r => r[0] === name) || []), fig = s => (s || '').split(' ')[0];
  const [y1, y2] = years.slice(-2);
  check('two years of cards were seen', years.length >= 3, years.map(y => y.plate));
  check('a year opens on the figures the year before closed on', !!y2 && ['treasury', 'product'].every(n => row(y2, n)[1] === fig(row(y1, n)[3])), [y1, y2]);
  check('and the product moves across the year', !!y2 && row(y2, 'product')[1] !== fig(row(y2, 'product')[3]) && row(y1, 'product')[1] !== fig(row(y1, 'product')[3]), [y1, y2]);
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
