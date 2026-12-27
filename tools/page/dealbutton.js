// Page test, item 994: the peace table's demands and the Market page's openings are not taken for one another, and a page that
// fails to draw does not stop the clock. Found 24 Dec 2026 by pressing everything on two worlds at war.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/dealbutton.js [page.html]
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(process.argv[2] || path.resolve(__dirname, '../../out/game/strata.html'));
let failed = 0;
const check = (n, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  got ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch(), errs = [];
  // (which seat has a war to win and a good to aid moves with the balance: the first that has both)
  let pressed = null, p = null;
  for (const at of [7, 3, 5].flatMap(w => [160, 80].flatMap(e => [3, 0, 1, 2].map(s => `#world=${w}&era=${e}&seat=${s}`)))) {
  if (p) await p.context().close();
  errs.length = 0;
  p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE + '?bench&noahead' + at); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(400); await p.click('#begin'); await p.waitForTimeout(200);
  pressed = await p.evaluate(() => {
    const S = __strata, card = document.getElementById('card');
    const near = S.frame().seat.borders.map(x => x[0]); let k = 0; for (const q of near) if (S.declare(q)) { k++; break; }
    for (let i = 0; i < 12 && !document.querySelector('[data-demand]:not([disabled])'); i++) { card.hidden = true; const o = document.querySelector('[data-opt]:not([disabled])'); if (o) o.click(); S.month(); card.hidden = true; strataPanel.open('realm', 'war'); }
    const n = document.querySelectorAll('[data-demand]').length, got = [];
    for (let i = 0; i < n; i++) { const d = document.querySelectorAll('[data-demand]')[i]; if (d && !d.disabled) { got.push(d.dataset.demand); d.click(); } }
    return { war: k, got };
  });
  const fits = await p.evaluate(() => { const s = __strata.frame().seat; if (s.over) return false; strataPanel.open('realm', 'market'); const r = !!document.querySelector('.wmk [data-deal][data-handopen]'); strataPanel.open('realm', 'war'); return r; });
  if (pressed.got.length && fits) break;
  }
  check('a war is on and its peace table has demands to press', pressed.got.length > 0, pressed);
  check('none of them is written down as a trade', !((await p.evaluate(() => JSON.parse(localStorage.getItem('strata-deals') || '{"v":[]}'))).v.length), await p.evaluate(() => localStorage.getItem('strata-deals')));
  const market = await p.evaluate(() => { strataPanel.open('realm', 'market'); return document.getElementById('pane-realm').innerText; });
  check('the Market page opens after it', /openings/i.test(market) && errs.length === 0, [market.slice(0, 80), errs]);
  // and the other way round: an opening's button does what it says, and is not taken for a demand
  const aid = await p.evaluate(async () => {
    document.getElementById('card').hidden = true; strataPanel.open('realm', 'market'); const b = document.querySelector('.wmk [data-deal][data-handopen]'); if (!b) return null;
    const was = document.querySelectorAll('#pane-realm [data-hand]').length; b.click(); return [was, document.querySelectorAll('#pane-realm [data-hand]').length, JSON.parse(localStorage.getItem('strata-deals') || '{"v":[]}').v.length];
  });
  check('an opening\'s "Aid it" opens the hand on that good and is written down once', !!aid && aid[1] > aid[0] && aid[2] === 1, aid);
  // an order on the hegemony page is read back at once: the treasury shown is the one after it
  const post = await p.evaluate(async () => {
    const seen = () => { const x = [...document.querySelectorAll('[data-raise]:not([disabled])')].find(b => b.getClientRects().length); return x; };
    let b = null; for (const r of [...document.querySelectorAll('#rail [data-rail]')].map(x => x.dataset.rail)) { if (!strataPanel.isOpen() || strataPanel.at() !== r) document.querySelector('#rail [data-rail="' + r + '"]').click(); const n = document.querySelectorAll('#paneltabs button').length; for (let i = 0; i < n && !(b = seen()); i++) document.querySelectorAll('#paneltabs button')[i].click(); if (b || (b = seen())) break; }
    if (!b) return null; const was = __strata.frame().seat.treasury; b.click(); return [was, __strata.frame().seat.treasury, JSON.parse(__strata.state()).seat.treasury];
  });
  check('a post raised is paid for on the page at once', !!post && post[1] < post[0] && Math.abs(post[1] - post[2]) < 1, post);
  // the clock, with a page that fails under it
  const date = () => p.$eval('#year', x => x.textContent);
  const run = async () => { await p.evaluate(() => { const c = document.getElementById('card'); c.hidden = true; document.querySelector('#speed [data-s="4"]').click(); if (document.getElementById('clock').dataset.run !== '1') document.getElementById('play').click(); }); await p.waitForTimeout(1500); };
  await p.evaluate(() => { const y = document.getElementById('year'); let n = 0; Object.defineProperty(y, 'innerHTML', { configurable: true, set(v) { if (n++ < 1) throw new Error('a drawing that fails'); delete y.innerHTML; y.innerHTML = v; } }); });
  await run(); const d1 = await date(); await run(); const d2 = await date();
  check('the fault is reported', errs.some(e => /a drawing that fails/.test(e)), errs);
  check('and the clock goes on', d1 !== d2, [d1, d2]);
  check('no other page errors', errs.every(e => /a drawing that fails/.test(e)), errs);
  await b.close(); process.exit(failed ? 1 : 0);
})();
