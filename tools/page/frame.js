// Page test, items 550 to 552 (and 95, 368, 526): Victoria 3's frame. Raven, 22 Dec 2026: "a ui
// real estate freer pass", "adhere to Victoria 3's ui design a lot harder. at least in shape,
// position, and flow." Run after `cargo run --release --bin strata -- game`:
//   node tools/page/frame.js
// Checks, in play on a wide screen: the top bar is one row and every figure in it is in sight; a
// rail of eleven marks stands down the left edge and each opens its page beside it; the page shuts
// by its mark, the cross and Esc, and the map takes the room; the clock and what wants an answer
// stand over the map's right edge; the lens stands at the bottom centre; the names the tutorial
// points at are there. On a narrow screen the stacked frame and its tabs stand.
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo#world=6963&era=160';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const errs = [];
  for (const [w, h] of [[1280, 720], [1920, 1080]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
    check(w + ': no rail while a seat is chosen', !(await p.isVisible('#rail')), null);
    await p.click('#begin'); await p.waitForTimeout(400);
    const box = id => p.$eval(id, e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom }; });
    const fr = await box('#frame'), top = await box('#top'), tk = await box('#ticker');
    check(w + ': the top bar is one row with the figures in it', top.h < fr.h * 0.08 && tk.y >= top.y && tk.b <= top.b + 1, [top, tk]);
    const cut = await p.$$eval('#ticker .res', (xs) => { const t = document.getElementById('ticker').getBoundingClientRect(); return xs.filter(x => x.getBoundingClientRect().right > t.right + 1).length; });
    check(w + ': every figure in the bar is in sight', cut === 0, cut);
    const rail = await p.$$eval('#rail [data-rail]', xs => xs.filter(x => x.offsetWidth).map(x => [x.dataset.rail, x.getAttribute('aria-label'), !!x.querySelector('svg.ic'), x.getBoundingClientRect().left]));
    check(w + ': the rail holds a mark for each page, down the left edge (' + rail.length + ')', rail.length >= 8 && rail.every(r => r[1] && r[2] && r[3] < fr.x + fr.w * 0.04), rail);
    check(w + ': the old tab strip and the realm\'s sub-tabs are gone', !(await p.isVisible('.tabs')) && !(await p.isVisible('#pane-realm nav.subtabs')), null);
    const open = await box('#map'), side = await box('#side');
    check(w + ': the page is docked beside the rail, left of the map', side.x < open.x && side.r <= open.x + 2 && side.w < fr.w * 0.42, [side, open]);
    for (const [key, head] of [['realm:build', /construction/i], ['realm:war', /war and peace/i]]) {
      await p.click(`#rail [data-rail="${key}"]`); await p.waitForTimeout(250);
      const got = await p.evaluate(() => ({ title: document.getElementById('paneltitle').textContent, h: [...document.querySelectorAll('#pane-realm > :not([hidden]) > h3')].map(x => x.textContent).join(' | '), at: strataPanel.at() }));
      check(w + ': the rail opens ' + key + ' (' + got.title + ')', got.at === key && head.test(got.h) && await p.$eval(`#rail [data-rail="${key}"]`, x => x.getAttribute('aria-pressed') === 'true'), got);
    }
    // item 881: one mark for the four pages of politics; it opens the one last read, and a press while open walks the four
    const pol = async () => { await p.click('#rail [data-rail="politics"]'); await p.waitForTimeout(300); return p.evaluate(() => ({ at: strataPanel.at(), open: strataPanel.isOpen(), pressed: document.querySelector('#rail [data-rail="politics"]').getAttribute('aria-pressed'), tabs: [...document.querySelectorAll('#paneltabs button')].filter(b => b.offsetWidth > 0).map(b => b.dataset.rail + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')) })); };
    check(w + ': the rail has no mark of its own for movements, classes, laws or hegemony', await p.evaluate(() => !document.querySelector('#rail [data-rail="realm:causes"], #rail [data-rail="realm:classes"], #rail [data-rail="realm:laws"], #rail [data-rail="realm:hegemony"]')), null);
    const p1 = await pol();
    check(w + ': the Politics mark opens the first of the four, with the four as tabs in its head', p1.open && p1.at === 'realm:causes' && p1.pressed === 'true' && p1.tabs.length >= 2 && p1.tabs[0] === 'realm:causes*', p1);
    const walk = [p1.at]; for (let k = 0; k < p1.tabs.length; k++) walk.push((await pol()).at);
    check(w + ': pressed while open it walks the four and comes round (' + walk.join(' > ') + ')', new Set(walk.slice(0, -1)).size === p1.tabs.length && walk[walk.length - 1] === walk[0] && walk.every(x => /^realm:(causes|classes|laws|hegemony)$/.test(x)), walk);
    await p.evaluate(() => strataPanel.open('realm', 'laws')); await p.waitForTimeout(200);
    await p.keyboard.press('Escape'); await p.waitForTimeout(250); if (await p.evaluate(() => strataPanel.isOpen())) { await p.evaluate(() => strataPanel.close()); }
    const p2 = await pol();
    check(w + ': shut and pressed again, it opens the page last read (Laws)', p2.at === 'realm:laws' && p2.tabs.includes('realm:laws*'), p2);
    await p.click('#panelwide'); await p.waitForTimeout(250);
    const dock = await p.evaluate(() => ({ full: document.body.classList.contains('panelfull'), tabs: [...document.querySelectorAll('#paneltabs button')].filter(b => b.offsetWidth > 0).length, head: document.getElementById('paneltitle').textContent }));
    check(w + ': beside the map the four are still tabs under the head', !dock.full && dock.tabs === p2.tabs.length && /Politics/.test(dock.head), dock);
    await p.click('#paneltabs [data-rail="realm:classes"]'); await p.waitForTimeout(250);
    check(w + ': and a tab there opens its page beside the map too', await p.evaluate(() => strataPanel.at() === 'realm:classes' && !document.body.classList.contains('panelfull')), null);
    await p.click('#panelwide'); await p.waitForTimeout(200);
    await p.keyboard.press('F6'); await p.waitForTimeout(250);
    check(w + ': F6 presses the Politics mark, F7 the next (War)', /^realm:(causes|classes|laws|hegemony)$/.test(await p.evaluate(() => strataPanel.at())), await p.evaluate(() => strataPanel.at()));
    await p.keyboard.press('F7'); await p.waitForTimeout(250);
    check(w + ': F7 opens War', await p.evaluate(() => strataPanel.at()) === 'realm:war', null);
    await p.click('#rail [data-rail="realm:war"]'); await p.waitForTimeout(350);
    const shut = await box('#map');
    check(w + ': its mark again shuts the page and the map takes the room (' + Math.round(open.w) + ' to ' + Math.round(shut.w) + ' px)', !(await p.isVisible('#side')) && shut.w > fr.w * 0.93 && shut.w > open.w * 1.4, [open.w, shut.w]);
    await p.click('#rail [data-rail="legends"]'); await p.waitForTimeout(250);
    check(w + ': Legends opens from the rail', await p.isVisible('#pane-legends'), null);
    await p.click('#panelclose'); await p.waitForTimeout(250);
    check(w + ': the cross shuts the page', !(await p.isVisible('#side')), null);
    await p.keyboard.press('F2'); await p.waitForTimeout(250);
    check(w + ': F2 opens the second page', await p.evaluate(() => strataPanel.isOpen() && strataPanel.at()) === 'realm:build', null);
    await p.mouse.move(fr.x + fr.w * 0.8, fr.y + fr.h * 0.5); await p.waitForTimeout(100);
    await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    check(w + ': Esc shuts the page', !(await p.isVisible('#side')), null);
    // a region chosen on the map opens its page
    await p.mouse.click(fr.x + fr.w * 0.5, fr.y + fr.h * 0.5); await p.waitForTimeout(400);
    check(w + ': a region chosen on the map opens the Region page', await p.evaluate(() => strataPanel.isOpen() && strataPanel.at()) === 'region' && await p.isVisible('#pane-region nav.subtabs'), await p.evaluate(() => strataPanel.at()));
    const map = await box('#map'), clock = await box('#clock'), lens = await box('#modebtn'), out = await box('#outliner'), zoom = await box('#mapzoom');
    check(w + ': the clock stands over the map\'s top right corner', clock.r > map.r - 40 && clock.x > map.x && clock.y >= top.b && clock.y < map.y + map.h * 0.15, [clock, map]);
    check(w + ': what wants an answer stands under the clock, on the right edge', out.r > map.r - 30 && out.y >= clock.b - 2, [out, clock]);
    check(w + ': the lens stands at the bottom of the map, clear of the zoom', lens.y > map.y + map.h * 0.85 && lens.r < zoom.x, [lens, zoom]);
    const tut = await p.$$eval('[data-tut]', xs => xs.map(x => x.dataset.tut));
    const want = ['clock', 'ticker', 'map', 'mapmode', 'tabs', 'pane-realm', 'pane-region', 'pane-legends', 'alerts', 'waiting', 'chronicle', 'yearcard', 'menu', 'save', 'panel', 'panel-close', 'outliner', 'zoom', 'rail-overview', 'rail-build', 'rail-war', 'rail-region', 'rail-legends'];
    check(w + ': the tutorial\'s names are there', want.every(n => tut.includes(n)), want.filter(n => !tut.includes(n)));
    await p.close();
  }
  // a narrow screen keeps the stacked frame
  const q = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  q.on('pageerror', e => errs.push(e.message));
  await q.goto(PAGE); await q.waitForSelector('#begin', { timeout: 60000 });
  await q.click('#begin'); await q.waitForTimeout(400);
  check('narrow: the tabs stand and the rail does not', await q.isVisible('.tabs') && !(await q.isVisible('#rail')) && await q.isVisible('#pane-realm nav.subtabs'), null);
  check('narrow: the clock is in the top bar', await q.evaluate(() => { const c = document.getElementById('clock').getBoundingClientRect(), t = document.getElementById('top').getBoundingClientRect(); return c.top >= t.top && c.bottom <= t.bottom + 1; }), null);
  check('no script errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
