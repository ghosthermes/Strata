// Page test, item 950: a tooltip's "more" holds every paragraph of its glossary entry. Until then it
// held only the second, so whatever stood in a third or later one could not be read anywhere.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/moretext.js [shot]
const path = require('path'), fs = require('fs');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo#world=7&era=160&seat=';
let failed = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) failed++; };
// the entries as they are written: [key] then `text = ` lines
const src = fs.readFileSync(path.resolve(__dirname, '../../crates/cli/assets/text/glossary.txt'), 'utf8'), want = {};
let key = null;
for (const l of src.split('\n')) { const k = l.match(/^\[(.+)\]$/), t = l.match(/^text = (.*)$/); if (k) want[key = k[1]] = []; else if (t) want[key].push(t[1]); }
want.line[0] = 'Your goal: ' + want.line[0].replace(/^./, c => c.toLowerCase());   // (item 1102: under the ruler's slogan the first line says that it is the goal)
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1600, height: 900 } }), errs = [];
  p.on('pageerror', e => errs.push(e.message));
  const sit = async n => { await p.goto('about:blank'); await p.goto(PAGE + n); await p.waitForSelector('#begin', { timeout: 60000 }); await p.click('#begin'); await p.waitForTimeout(500); };
  await sit(6);
  const long = Object.keys(want).filter(k => want[k].length > 2), short = [];
  for (const k of long) {
    await p.evaluate(k => { let e = document.getElementById('mt-word'); if (e) e.remove(); e = document.createElement('span'); e.id = 'mt-word'; e.className = 'tt'; e.tabIndex = 0; e.dataset.t = k; e.textContent = k; e.style.cssText = 'position:absolute;left:600px;top:200px;z-index:60;background:#000'; document.getElementById('frame').appendChild(e); }, k);
    await p.mouse.move(5, 895); await p.waitForTimeout(350); await p.hover('#mt-word'); await p.waitForSelector('.tip[data-key="' + k + '"]', { timeout: 4000 }).catch(() => {});
    const got = await p.evaluate(k => { const t = document.querySelector('.tip[data-key="' + k + '"]'); return t && { all: t.textContent, n: t.querySelectorAll('details.more p').length }; }, k);
    if (!got || got.n !== want[k].length - 1 || !want[k].every(x => got.all.includes(x))) short.push(k);
    if (process.argv[2] && k === 'bank law') { await p.waitForTimeout(1900); await p.click('.tip details.more summary'); await p.waitForTimeout(200); await p.screenshot({ path: process.argv[2] + '-more.png' }); }
  }
  ok(long.length > 10 && !short.length, `all ${long.length} entries of three paragraphs or more are told whole` + (short.length ? ', but not ' + short.join(', ') : ''));
  // (item 954) a "?" note of several paragraphs folds the same way: the first stands, the rest is under "more"
  // (the long notes hang on a bill, a war or a kind of building: which seat has one moves with every change of balance)
  let note = null;
  for (const n of [6, 1, 3, 9, 11, 13, 14, 17]) {
    if (note) break;
    if (n !== 6) await sit(n);
    const rail = await p.$$eval('#rail button, [data-tab]', x => x.filter(e => e.offsetParent).length);
    for (let i = 0; i < rail && !note; i++) {
      await p.evaluate(i => { const e = [...document.querySelectorAll('#rail button, [data-tab]')].filter(e => e.offsetParent)[i]; if (e) e.click(); }, i); await p.waitForTimeout(250);
      note = await p.evaluate(() => { const e = [...document.querySelectorAll('.qm')].find(e => e.offsetParent && /who is for a law|governing bloc|owners' building|will to fight/.test(e.dataset.t)); if (!e) return null; e.scrollIntoView({ block: 'center' }); e.id = 'mt-note'; return e.dataset.t; });
    }
  }
  if (note) { await p.waitForTimeout(200); await p.hover('#mt-note'); await p.waitForSelector('.tip details.more', { state: 'attached', timeout: 4000 }).catch(() => {}); }
  const folded = await p.evaluate(() => { const t = [...document.querySelectorAll('.tip')].pop(); return t ? t.querySelectorAll('details.more p').length : 0; });
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] + '-note.png' });
  ok(folded > 0, `a long "?" note folds its later paragraphs under "more" (${note}, ${folded} folded)`);
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close(); process.exit(failed ? 1 : 0);
})();
