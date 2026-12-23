// Page test, items 850 and 851: a page that keeps what did not change must read exactly as the
// page written whole. Thesis: the realm's page and the top row are written whole at every beat,
// so they can never be out of step. Counter: at the top speed that writing cost five times what
// the engine did. Synthesis: only what differs is changed, parts that came out the same are left
// unread, and inner pages not open wait a second at most while the clock runs fast. This test
// holds the synthesis to the thesis: month by month, on every inner page, in three worlds, the
// mended page and the same page written whole are set side by side (`STRATA_BENCH.mendCheck`),
// and after a run at the top speed the page at the pause is the whole page again.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/mend.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
const SUBS = ['overview', 'build', 'budget', 'market', 'causes', 'classes', 'laws', 'hegemony', 'war'];
// (a question on the screen is answered with its first plain answer, so the months go on)
const answer = () => { const c = document.querySelector('#card'); if (c && !c.hidden) { const b = [...c.querySelectorAll('button')].filter(e => !e.disabled && e.offsetParent && !/Leave|Abdicate|New|Load|Main menu/i.test(e.textContent))[0]; if (b) b.click(); } };

async function world(b, seed, era, months) {
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  await p.goto(PAGE + '?bench#world=' + seed + '&era=' + era); await p.waitForSelector('#begin', { timeout: 120000 });
  await p.click('#begin'); await p.waitForTimeout(500);
  const bad = [];
  for (let m = 0; m < months; m++) {
    await p.evaluate(() => window.__strata.month()); await p.evaluate(answer);
    if (m % 4 === 0) await p.evaluate(s => { const b = document.querySelector('#pane-realm nav.subtabs [data-sub="' + s + '"]'); if (b) b.click(); }, SUBS[(m / 4) % SUBS.length]);
    const r = await p.evaluate(() => window.STRATA_BENCH.mendCheck());
    for (const k of Object.keys(r)) if (r[k]) bad.push({ month: m, where: k, mended: r[k][0], whole: r[k][1] });
  }
  // the top speed: inner pages not open are left unwritten, and the pause writes the page whole
  await p.evaluate(() => { const b = document.querySelector('#pane-realm nav.subtabs [data-sub="overview"]'); if (b) b.click(); });
  const before = await p.evaluate(() => ({ m: window.STRATA_BENCH.mend(), d: window.STRATA_BENCH.mapDraws() }));
  await p.keyboard.press('5'); await p.click('#play');
  for (let k = 0; k < 16; k++) { await p.waitForTimeout(250); await p.evaluate(answer); if (await p.evaluate(() => document.querySelector('#clock').dataset.run !== '1')) await p.click('#play'); }
  if (await p.evaluate(() => document.querySelector('#clock').dataset.run === '1')) await p.click('#play');
  await p.waitForTimeout(300); await p.evaluate(answer);
  const after = await p.evaluate(() => ({ m: window.STRATA_BENCH.mend(), d: window.STRATA_BENCH.mapDraws(), bar: [...document.querySelectorAll('#pane-realm > nav.subtabs')].length, check: window.STRATA_BENCH.mendCheck() }));
  for (const k of Object.keys(after.check)) if (after.check[k]) bad.push({ month: 'after the run', where: k, mended: after.check[k][0], whole: after.check[k][1] });
  await p.close();
  return { bad, errs, unseen: after.m.unseen - before.m.unseen, same: after.m.same, kept: after.m.kept, changed: after.m.changed, rode: after.d.rode - before.d.rode, bars: after.bar };
}

(async () => {
  const b = await chromium.launch();
  let failed = 0;
  const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) failed++; };
  for (const [seed, era, months] of [[1015, 80, 48], [1031, 160, 36], [1007, 240, 36]]) {
    const r = await world(b, seed, era, months);
    check(r.bad.length === 0, `world ${seed}, year ${era}: the mended page reads as the page written whole, ${months} months over every inner page`);
    if (r.bad.length) console.log(JSON.stringify(r.bad.slice(0, 3), null, 1));
    check(r.errs.length === 0, `world ${seed}: no script error` + (r.errs.length ? ' ' + JSON.stringify(r.errs.slice(0, 3)) : ''));
    check(r.kept > r.changed, `world ${seed}: more is kept than changed (${r.kept} kept, ${r.changed} changed, ${r.same} parts left unread)`);
    check(r.unseen > 0, `world ${seed}: at the top speed the inner pages not open were left unwritten (${r.unseen} times)`);
    check(r.bars === 1, `world ${seed}: one bar of inner tabs (${r.bars})`);
    check(r.rode > 0, `world ${seed}: the sun, the weather and the waves rode the beat's drawing (${r.rode} times)`);
  }
  await b.close();
  console.log(failed ? `mend: ${failed} FAILED` : 'mend: all pass');
  process.exit(failed ? 1 : 0);
})();
