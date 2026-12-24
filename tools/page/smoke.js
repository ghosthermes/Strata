// Page test: the game starts, runs and every page opens without a script error, in a
// landscape and a portrait window. Run after `cargo run --release --bin strata -- game`:
//   node tools/page/smoke.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  for (const [shape, w, h, touch] of [['landscape', 1280, 720, false], ['portrait', 390, 844, true]]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, hasTouch: touch });
    const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(700);
    check(shape + ': the start card offers a seat', await p.$('#begin') !== null, null);
    // the theme card's palette strips run the width of each pack (Raven's QA note, 4 Dec: squashed)
    await p.evaluate(() => { const d = document.querySelector('details.setup'); if (d) d.open = true; }); await p.click('#themebtn'); await p.waitForTimeout(250);
    const strips = await p.$$eval('.pack', ps => ps.map(x => x.querySelector('.sw').getBoundingClientRect().width / x.getBoundingClientRect().width));
    check(shape + ': theme swatches span their packs', strips.length === 10 && strips.every(r => r > 0.9), strips);
    await p.click('#th-back'); await p.waitForTimeout(250);
    await p.click('#begin'); await p.waitForTimeout(300);
    const y0 = await p.$eval('#year', e => e.textContent);
    await p.click('#play'); await p.waitForTimeout(3000); await p.click('#play'); await p.waitForTimeout(300);
    // a card raised while running (a danger, a dilemma) is closed, not answered
    for (let i = 0; i < 4 && !(await p.$eval('#card', c => c.hidden)); i++) {
      const go = await p.$('#card #goon');
      if (go) await go.click().catch(() => {}); else await p.keyboard.press('Escape');
      await p.waitForTimeout(200);
    }
    const y1 = await p.$eval('#year', e => e.textContent);
    check(shape + ': the clock runs', y1 !== y0, [y0, y1]);
    const opened = [];
    // (item 550) on a wide screen every page opens from the rail; on a narrow one from the tabs
    for (const key of await p.$$eval('#rail [data-rail]', xs => xs.map(x => x.dataset.rail))) {
      const r = await p.$(`#rail [data-rail="${key}"]`);
      if (!r || !(await r.isVisible())) continue;
      await r.click({ timeout: 2000 }).then(() => opened.push(key), () => {}); await p.waitForTimeout(150);
      // (item 881) the four pages of politics share one mark: each is a tab in the page's head
      if (key === 'politics') for (const k of await p.$$eval('#paneltabs [data-rail]', xs => xs.map(x => x.dataset.rail))) {
        const t = await p.$(`#paneltabs [data-rail="${k}"]`);
        if (t && await t.isVisible()) { await t.click({ timeout: 2000 }).then(() => opened.push(k), () => {}); await p.waitForTimeout(150); }
      }
    }
    for (const tab of ['realm', 'region', 'legends']) {
      const t = await p.$(`.tabs [data-tab="${tab}"]`);
      if (t && await t.isVisible()) { await t.click().catch(() => {}); opened.push(tab); } else await p.evaluate(t => strataPanel.open(t), tab);
      await p.waitForTimeout(250);
      // the sub-tab bar is drawn again on every click, so each one is looked up afresh by name
      const names = await p.$$eval(`#pane-${tab} nav.subtabs [data-sub]`, xs => xs.map(x => x.dataset.sub));
      for (const name of names) {
        const s = await p.$(`#pane-${tab} nav.subtabs [data-sub="${name}"]`);
        if (!s || !(await s.isVisible())) continue;
        await s.click({ timeout: 2000 }).then(() => opened.push(tab + '/' + name), () => {});
        await p.waitForTimeout(150);
      }
    }
    check(shape + ': pages opened (' + opened.length + ')', opened.length >= 15, opened);
    if (await p.$eval('#card', c => c.hidden)) {
      await p.click('#menubtn'); await p.waitForTimeout(200);
      check(shape + ': the menu opens', await p.$eval('#card', c => !c.hidden), null);
    }
    check(shape + ': no script errors', errs.length === 0, errs);
    await p.close();
  }
  await b.close();
  process.exit(failed ? 1 : 0);
})();
