// Page test, item 996: the game by keyboard, and the comfort settings kept. Run after
// `cargo run --release --bin strata -- game`:
//   node tools/page/keys.js
// Checks: Tab goes into the start card first; with a card open Tab never lands under it, and the
// card gives the focus back when it shuts; a choice that writes the card anew keeps the focus on
// that choice; a page opened by its F key takes the next Tab; a figure of the top bar opens its
// window by Enter; every stop shows a ring; text size, calm motion and the dyslexia font survive
// a reload, and calm motion leaves no animation running.
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo#world=6963&era=160';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } }), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
    const at = () => p.evaluate(() => { const e = document.activeElement; return { id: e.id, card: !!e.closest('#card'), side: !!e.closest('#side'), body: e === document.body, ring: getComputedStyle(e).outlineStyle !== 'none', what: (e.id || e.className) + ' ' + e.textContent.trim().slice(0, 20), v: e.dataset.vw + e.dataset.v }; });
    const tab = async n => { const o = []; for (let i = 0; i < n; i++) { await p.keyboard.press('Tab'); o.push(await at()); } return o; };
    let s = await tab(5);
    check('the first Tabs go into the start card', s.every(x => x.card && x.ring), s);
    await p.focus('#begin'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    await p.evaluate(() => { const t = document.getElementById('tut-off'); if (t) t.click(); strataPanel.close(); });
    await p.focus('#menubtn'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
    s = await tab(24);
    check('with the menu open Tab stays in the card, a ring on every stop', s.every(x => (x.card && x.ring) || x.body) && s.filter(x => x.card).length > 8, s.filter(x => !x.card));
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    check('shut, the menu gives the focus back to its button', (await at()).id === 'menubtn', await at());
    await p.keyboard.press('Enter'); await p.focus('#m-view'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
    await p.focus('#vw-uis'); for (let i = 0; i < 3; i++) await p.keyboard.press('ArrowRight'); await p.waitForTimeout(250);
    check('the arrow keys move the interface size, and keep the focus', await p.evaluate(() => document.activeElement.id === 'vw-uis' && JSON.parse(localStorage.getItem('strata-view')).uis === 1.15), await at());
    for (const [k, v] of [['calm', '1']]) {
      await p.focus('[data-vw="' + k + '"][data-v="' + v + '"]'); await p.keyboard.press('Enter'); await p.waitForTimeout(250);
      const f = await at(); check('choosing ' + k + ' by key takes, and keeps the focus', f.v === k + v && await p.evaluate(([k, v]) => String(JSON.parse(localStorage.getItem('strata-view'))[k]) === v, [k, v]), f);
    }
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    await p.keyboard.press('F2'); await p.waitForTimeout(200); s = await tab(3);
    check('a page opened by its F key takes the next Tab', s.every(x => x.side), s);
    check('calm motion leaves no animation running', await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length) === 0, null);
    await p.focus('#ticker .res[data-fig] .tt'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
    check('Enter on a figure of the top bar opens its window', await p.evaluate(() => !document.getElementById('card').hidden), null);
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    await p.evaluate(() => { document.getElementById('dys').click(); __strata.autosave(); });
    await p.reload(); await p.waitForFunction(() => document.getElementById('loading').hidden && !document.getElementById('card').hidden, null, { timeout: 60000 });
    const kept = await p.evaluate(() => ({ c: document.body.className, u: document.getElementById('frame').style.getPropertyValue('--uis') }));
    check('text size, calm motion and the dyslexia font survive a reload', /\bcalm\b/.test(kept.c) && /\bdysfont\b/.test(kept.c) && kept.u === '1.15', kept);
    s = await tab(4); check('on the title menu Tab goes into the card', s.every(x => x.card || /bed/.test(x.what)) && s.some(x => x.card), s);
    check('no page errors', errs.length === 0, errs);
  } finally { await b.close(); }
  console.log(failed ? 'keys: FAILED ' + failed : 'keys: all pass'); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
