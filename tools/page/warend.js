// Page test, items 534 and 535, on a game a player sent from itch.io (0.151.0, world 7060): a
// realm that gave in and took the player's order, with no land moving. The card and the play log
// said "No land changed hands, Signed at the table"; and the year's card set the last reading of
// a year against the first of the next, so the product read the same on both sides.
// Checks: the war's card says Won and that their will gave out, and lists the terms; a year's
// card opens on the figures the year before closed on, and its product moves.
//   node tools/page/warend.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench#world=7060&era=160' + require('./recorded-balance.js');
const RUN = require('./warend-run.json');
// The war's end as the test states it: a foe, the land that moved, the chronicle's lines. Used
// when the recorded game's own war does not come, as on an engine that has since moved that world.
const madeEnd = (p, o) => p.evaluate(o => {
  const f = window.__strata.frame(), me = f.pn[f.seat.polity], foe = f.r.find(r => r[1] !== f.seat.polity)[1], name = f.pn[foe];
  const reg = f.r.findIndex(r => r[1] === foe), fill = t => t.replace(/\{foe\}/g, name).replace(/\{me\}/g, me);
  window.STRATA_BENCH.warEndCard({ w: { name, foe, key: 'made', y: f.y, since: f.y, a: [f.seat.polity], b: [foe], age: 1.5, score: 0.4, will: [60, 12], dead: [900, 2100] },
    won: o.take ? [reg] : [], lost: [], ev: [f.y, 0, 21, fill(o.peace)], fell: o.fell ? [f.y, 0, 20, fill(o.fell)] : null, by: null });
  const c = document.querySelector('#card');
  return { card: c.innerText, foe: name, me, taken: (c.querySelector('.ins') || {}).textContent || '' };
}, o);
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin'); await p.waitForTimeout(300);
  await p.click('#begin'); await p.waitForTimeout(300);
  await p.evaluate(() => { document.querySelector('#card').hidden = true; });
  // One look at the page, and one step on: answer an open card, keep the clock running.
  const look = () => p.evaluate(() => {
    const c = document.querySelector('#card'), l = document.querySelector('#lvup'), f = window.__strata.frame();
    const rows = l && !l.hidden ? [...l.querySelectorAll('.row')].map(r => [...r.children].map(x => x.textContent)) : null;
    return { card: c.hidden ? '' : c.innerText, plate: rows ? l.querySelector('.plate').textContent : '', rows, run: document.querySelector('#clock').dataset.run, over: !!(f.seat && f.seat.over) };
  });
  const step = async st => {
    if (st.card) await p.evaluate(() => { const c = document.querySelector('#card'); const o = c.querySelector('[data-opt]:not([disabled])') || c.querySelector('button'); if (o) o.click(); c.hidden = true; });
    if (st.run !== '1') await p.click('#play').catch(() => {});
    await p.waitForTimeout(250);
  };
  // The year's cards are read on the world's own first years, before the recorded game is loaded:
  // on an engine that has since moved this world the recorded realm falls within two years, and a
  // fallen realm is shown no year's card. A card counts its figures up after it opens, so each
  // year keeps the last reading of its card, and the year still on screen at the end is left out.
  await p.evaluate(() => document.querySelector('#speed [data-s="5"]').click());
  const years = [];
  for (let k = 0; k < 400 && years.length < 4; k++) {
    const st = await look();
    if (st.over) break;
    if (st.rows) { const y = years.find(y => y.plate === st.plate); if (y) y.rows = st.rows; else years.push({ plate: st.plate, rows: st.rows }); }
    await step(st);
  }
  if (years.length >= 4) years.pop();
  await p.evaluate(() => { const b = document.querySelector('#pause'); if (document.querySelector('#clock').dataset.run === '1' && b) b.click(); document.querySelector('#card').hidden = true; });
  await p.click('#savebtn'); await p.waitForTimeout(200);
  await p.fill('#savecode', RUN.code); await p.click('#saveload');
  await p.waitForFunction(() => /^Y 168/.test(document.querySelector('#year').innerText), null, { timeout: 60000 });
  await p.evaluate(() => { document.querySelector('#card').hidden = true; document.querySelector('#speed [data-s="5"]').click(); });
  let war = '';
  for (let k = 0; k < 600 && !war; k++) {
    const st = await look();
    if (/Peace with the/.test(st.card)) { war = st.card; break; }
    if (st.over) break;
    await step(st);
  }
  if (/Peace with the Combine Joxqu/.test(war)) check('the war ends on its card', true, '');
  else {
    console.log('--   the recorded war does not come on this engine (it ends another way or not at all): the card is read from a stated end');
    await p.evaluate(() => { const b = document.querySelector('#pause'); if (document.querySelector('#clock').dataset.run === '1' && b) b.click(); });
    const m = await madeEnd(p, { take: false, fell: 'Year 1: The {foe} gave in.', peace: 'Year 1: The {me} and the {foe} made peace. The {foe} must live under communal relations. The {foe} pays the {me} 12 a year for five years.' });
    war = m.card;
    check('the war ends on its card', war.includes('Peace with the ' + m.foe), war.slice(0, 200));
  }
  check('a realm that gave in is a war won, and the card says how', /\nWon\n/.test(war) && /Their will to fight gave out/.test(war) && !/No land changed hands|Signed at the table/.test(war), war.slice(0, 300));
  check('and the terms it took are listed', /must live under communal relations/.test(war) && /pays the /.test(war), war.slice(0, 900));
  const row = (y, name) => (y.rows.find(r => r[0] === name) || []), fig = s => (s || '').split(' ')[0];
  const [y1, y2] = years.slice(-2);
  check('two years of cards were seen', years.length >= 3, years.map(y => y.plate));
  check('a year opens on the figures the year before closed on', !!y2 && ['treasury', 'product'].every(n => row(y2, n)[1] === fig(row(y1, n)[3])), [y1, y2]);
  check('and the product moves across the year', !!y2 && row(y2, 'product')[1] !== fig(row(y2, 'product')[3]) && row(y1, 'product')[1] !== fig(row(y1, 'product')[3]), [y1, y2]);
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
