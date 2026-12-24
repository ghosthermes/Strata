// Page test, item 882. Ghosthermes, 23 Dec 2026: "pressing esc should bring up the mini main menu,
// with an option to return to the main menu there", and "a quit game button that would quit to
// desktop for downloaded copies". Run after `cargo run --release --bin strata -- game`:
//   node tools/page/escmenu.js
// Checks: Esc shuts what is open first (a page, a tooltip), and only with nothing open brings up
// the menu; the menu stops the clock; Esc again shuts it; the menu leads back to the main menu and
// the game is still there under Continue; a copy opened from disk has a Quit button that keeps
// the game and shuts the tab, or says the tab can be shut.
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo#world=7&era=160&seat=22';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const errs = [];
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
    await p.click('#begin'); await p.waitForTimeout(500);
    await p.evaluate(() => { for (let i = 0; i < 2; i++) window.__strata.month(); });
    const st = () => p.evaluate(() => ({ card: !document.getElementById('card').hidden, menu: !document.getElementById('card').hidden && !!document.getElementById('m-main'), panel: strataPanel.isOpen(), run: document.getElementById('clock').dataset.run, tip: !!document.querySelector('.tip') }));
    const esc = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(250); return st(); };
    for (let k = 0; k < 4 && (await st()).card; k++) await esc();   // (whatever the first month put up)
    await p.evaluate(() => strataPanel.open('realm', 'overview')); await p.waitForTimeout(200);
    const a = await esc();
    check('with a page open, Esc shuts the page and no menu comes', !a.panel && !a.card, a);
    await p.click('#play'); await p.waitForTimeout(400);
    const run0 = (await st()).run;
    // (the first run of the clock can bring a tutorial note: Esc shuts that first, as it should)
    let m = await esc(); if (!m.menu) m = await esc();
    check('with nothing open, Esc brings up the menu', m.menu, m);
    check('the menu stops the clock (it ran: ' + run0 + ')', run0 !== '0' ? m.run === '0' : m.run === '0', [run0, m.run]);
    check('the menu offers the way back to the main menu', await p.isVisible('#m-main') && await p.isVisible('#m-resume'), null);
    const c = await esc();
    check('Esc again shuts the menu', !c.card, c);
    // a tooltip is shut before any menu comes
    await p.evaluate(() => strataPanel.open('realm', 'overview')); await p.waitForTimeout(200);
    await p.hover('#rail [data-rail="realm:build"]'); await p.waitForTimeout(900);
    const t0 = await st(), t1 = await esc();
    check('Esc at a tooltip does not open the menu', !t1.menu, [t0, t1]);
    for (let k = 0; k < 3 && ((await st()).panel || (await st()).tip); k++) await esc();
    await p.mouse.move(900, 500);
    const m2 = (await st()).menu ? await st() : await esc();
    check('the menu comes again once all is shut', m2.menu, m2);
    const quit = await p.$('#m-quit');
    check('a copy opened from disk has a Quit button', !!quit, null);
    await p.click('#m-main'); await p.waitForTimeout(800);
    const title = await p.evaluate(() => ({ card: !document.getElementById('card').hidden, text: document.getElementById('card').textContent.slice(0, 400) }));
    check('Main menu leaves the game under Continue', title.card && /continue/i.test(title.text), title);
    // Quit: keep, then shut the tab; where the browser will not, a line says the tab can be shut
    const q = await b.newPage({ viewport: { width: 1280, height: 720 } });
    await q.goto(PAGE); await q.waitForSelector('#begin, #card button', { timeout: 60000 });
    await q.evaluate(() => { const g = document.getElementById('begin'); if (g) g.click(); }); await q.waitForTimeout(600);
    for (let k = 0; k < 6 && !(await q.evaluate(() => !document.getElementById('card').hidden && !!document.getElementById('m-quit'))); k++) { await q.keyboard.press('Escape'); await q.waitForTimeout(250); }
    const had = await q.evaluate(() => !!document.getElementById('m-quit'));
    if (had) await q.evaluate(() => document.getElementById('m-quit').click()).catch(() => {});
    // (a busy machine is slow to answer: up to ten seconds, not one)
    for (let k = 0; k < 40 && !q.isClosed(); k++) { await new Promise(r => setTimeout(r, 250)); if (await q.evaluate(() => (document.getElementById('m-quit') || {}).disabled).catch(() => false)) break; }
    const said = q.isClosed() ? 'shut' : await q.evaluate(() => { const x = document.getElementById('m-quit'); return x ? x.textContent : ''; });
    check('Quit shuts the tab, or says the game is kept and the tab can be shut (' + (q.isClosed() ? 'shut' : 'said') + ')', had && (q.isClosed() || /You can close this tab/.test(said)), said);
    check('no script errors', errs.length === 0, errs);
  } catch (e) { check('the run reached its end', false, String(e && e.message || e).split('\n')[0]); }
  await b.close().catch(() => {});
  console.log(failed ? failed + ' failed' : 'escmenu: all pass');
  process.exit(failed ? 1 : 0);
})();
