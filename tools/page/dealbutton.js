// Page test, item 994: the peace table's demands are not taken for trade openings, and a page that
// fails to draw does not stop the clock. Found 24 Dec 2026 by pressing everything on two worlds at war.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/dealbutton.js [page.html]
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(process.argv[2] || path.resolve(__dirname, '../../out/game/strata.html'));
let failed = 0;
const check = (n, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  got ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE + '?bench&noahead#world=6963&era=80'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.waitForTimeout(400); await p.click('#begin'); await p.waitForTimeout(200);
  const pressed = await p.evaluate(() => {
    const S = __strata, card = document.getElementById('card');
    const near = S.frame().seat.borders.map(x => x[0]); let k = 0; for (const q of near) if (S.declare(q)) { k++; break; }
    for (let i = 0; i < 12 && !document.querySelector('[data-deal]:not([data-pq]):not([disabled])'); i++) { card.hidden = true; const o = document.querySelector('[data-opt]:not([disabled])'); if (o) o.click(); S.month(); card.hidden = true; strataPanel.open('realm', 'war'); }
    const n = document.querySelectorAll('[data-deal]:not([data-pq])').length, got = [];
    for (let i = 0; i < n; i++) { const d = document.querySelectorAll('[data-deal]:not([data-pq])')[i]; if (d && !d.disabled) { got.push(d.dataset.deal); d.click(); } }
    return { war: k, got };
  });
  check('a war is on and its peace table has demands to press', pressed.got.length > 0, pressed);
  check('none of them is written down as a trade', !((await p.evaluate(() => JSON.parse(localStorage.getItem('strata-deals') || '{"v":[]}'))).v.length), await p.evaluate(() => localStorage.getItem('strata-deals')));
  const market = await p.evaluate(() => { strataPanel.open('realm', 'market'); return document.getElementById('pane-realm').innerText; });
  check('the Market page opens after it', /openings/i.test(market) && errs.length === 0, [market.slice(0, 80), errs]);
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
