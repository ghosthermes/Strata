// Page test, item 864: a picture the page reads back is kept in memory. Thesis: a small picture
// is drawn on a canvas and read straight back as an image address, which costs nothing. Counter:
// with a graphics card the browser draws a canvas on the card, and reading it back waits on the
// card: Raven's frame meter named the Build page's first writing at 473 ms and a newly opened
// region's page at 214 ms, where this machine, with no card, takes a few. Synthesis: every canvas
// that is read back is made with `willReadFrequently`, which keeps it in memory. A machine with
// no card cannot time the difference, so this test counts instead: over a new game's first
// pages, a region opened, a card with a woodcut and some months of play, no canvas may be read
// back that was not made to be read. And the pictures must still be there.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/pictures.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
const answer = () => { const c = document.querySelector('#card'); if (c && !c.hidden) { const b = [...c.querySelectorAll('button')].filter(e => !e.disabled && e.offsetParent && !/Leave|Abdicate|New|Load|Main menu/i.test(e.textContent))[0]; if (b) b.click(); } };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
  let failed = 0; const check = (ok, what) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) failed++; };
  // count every canvas read back, and whether it was made to be read
  await p.addInitScript(() => {
    window.__read = { n: 0, card: [] };
    const gc = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { if (k === '2d' && this.__kept === undefined) this.__kept = !!(o && o.willReadFrequently); return gc.apply(this, arguments); };
    const du = HTMLCanvasElement.prototype.toDataURL; HTMLCanvasElement.prototype.toDataURL = function () { window.__read.n++; if (!this.__kept) window.__read.card.push(this.width + 'x' + this.height); return du.apply(this, arguments); };
    const gi = CanvasRenderingContext2D.prototype.getImageData; CanvasRenderingContext2D.prototype.getImageData = function () { window.__read.n++; if (!this.canvas.__kept) window.__read.card.push('pixels ' + this.canvas.width + 'x' + this.canvas.height); return gi.apply(this, arguments); };
  });
  await p.goto(PAGE + '?bench#world=1015&era=80'); await p.waitForSelector('#begin', { timeout: 120000 }); await p.click('#begin'); await p.waitForTimeout(500);
  const pics = {};
  for (const sub of ['overview', 'build', 'budget', 'market', 'causes', 'classes', 'laws', 'hegemony', 'war']) {
    await p.evaluate(s => window.strataPanel.open('realm', s), sub); await p.waitForTimeout(150);
    pics[sub] = await p.evaluate(() => [...document.querySelectorAll('#pane-realm img')].filter(i => i.getClientRects().length && /^data:image\/png/.test(i.src)).length);
  }
  check(pics.build > 5, `the Build page shows its pictures (${pics.build})`);
  // regions opened one after another, the realm's own first
  const reg = await p.evaluate(async () => { const F = window.__strata.frame(), out = []; for (const i of [F.seat.region, 0, 1, 2, 3, 4]) { window.STRATA_BENCH.selectRegion(i); window.strataPanel.open('region'); await new Promise(r => setTimeout(r, 120)); out.push([...document.querySelectorAll('#pane-region img')].filter(x => /^data:image\/png/.test(x.src)).length); } return out; });
  check(reg.every(n => n > 3), `each region's page shows its pictures (${reg.join(', ')})`);
  // two years of months, questions answered as they come (their cards carry woodcuts and faces)
  for (let m = 0; m < 24; m++) { await p.evaluate(() => window.__strata.month()); await p.waitForTimeout(30); await p.evaluate(answer); if (m % 6 === 0) await p.evaluate(s => window.strataPanel.open('realm', s), ['build', 'classes', 'causes', 'overview'][(m / 6) % 4]); }
  const r = await p.evaluate(() => window.__read);
  check(r.n >= 30, `pictures were read back (${r.n})`);
  check(r.card.length === 0, `none of them from a canvas left on the graphics card (${r.card.length}${r.card.length ? ': ' + [...new Set(r.card)].slice(0, 8).join(', ') : ''})`);
  check(errs.length === 0, 'no script error' + (errs.length ? ' ' + JSON.stringify(errs.slice(0, 3)) : ''));
  await b.close(); console.log(failed ? `pictures: ${failed} FAILED` : 'pictures: all pass'); process.exit(failed ? 1 : 0);
})();
