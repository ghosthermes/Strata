// Item 842: the bill's card and its pin in the outliner tell one story, the engine's own. The
// card's forecast once reckoned a paid push as lasting for ever and left out the leagues that
// defend a threatened law, so it promised "about 4 years to pass" while the bill slid to defeat
// behind a pin that stood at 0%.
//   node tools/page/bill.js
const { chromium } = require('playwright');
const path = require('path');
const BASE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  let p; const errs = [];
  // (a fresh page each time: a game played on leaves a save the next load would offer to continue)
  const start = async () => {
    if (p) await p.context().close();
    p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto('about:blank'); await p.goto(BASE + '#world=77&era=160'); await p.waitForSelector('#begin', { timeout: 60000 });
    await p.click('#begin'); await p.waitForTimeout(800);
    await p.evaluate(() => { const t = document.querySelector('#tut-off, [data-tut-off]'); if (t) t.click(); });
  };
  const bill = () => p.evaluate(() => window.__strata.frame().seat.bill);
  const words = () => p.evaluate(() => { const x = [...document.querySelectorAll('.dil .billbar + div span')][1]; return x ? x.textContent : ''; });
  const pin = () => p.evaluate(() => { const x = [...document.querySelectorAll('#pins section')].find(s => /Bill/.test(s.textContent)); return x ? x.textContent.replace(/^[▾▸] /, '') : ''; });
  const month = () => p.evaluate(() => {
    window.__strata.month();
    const o = [...document.querySelectorAll('[data-opt]:not([disabled])')]; if (o.length) o[o.length - 1].click();
    const s = window.__strata.frame().seat; return { bill: s.bill, over: s.over };
  });
  // the laws open here, by how the sides stand on each: the one most backed and the one most opposed
  await start();
  const laws = await p.evaluate(() => window.__strata.frame().seat.laws.filter(l => !l[7]).map(l => [l[0], l[6], l[1]]).sort((a, c) => c[1] - a[1]));
  ok(laws.length > 1, 'laws are open to table (' + laws.length + ')');
  for (const [which, law] of [['the most backed', laws[0]], ['the most opposed', laws[laws.length - 1]]]) {
    await start();
    await p.evaluate(() => strataPanel.open('realm')); await p.evaluate(() => strataPanel.open('realm', 'laws')); await p.waitForTimeout(300);
    const vis = sel => p.evaluate(q => { const x = [...document.querySelectorAll(q)].find(e => e.offsetParent && !e.disabled); if (x) x.click(); return !!x; }, sel);
    await vis('[data-lawopen="' + law[0] + '"]'); await p.waitForTimeout(300);
    await vis('[data-law="' + law[0] + '"]'); await p.waitForTimeout(300);
    await p.evaluate(() => { const x = document.querySelector('#card .xclose, #card #figclose'); if (x) x.click(); });
    await p.evaluate(() => strataPanel.open('realm')); await p.evaluate(() => strataPanel.open('realm', 'laws')); await p.waitForTimeout(300);
    let bl = await bill();
    ok(!!bl && bl.law === law[0], which + ' law is on the table: ' + law[2]);
    if (!bl) continue;
    ok(typeof bl.rest === 'number' && typeof bl.push === 'number', 'the frame gives its pace without a push (' + bl.rest + ') and what a push adds (' + bl.push + ')');
    const w = await words(), pn = await pin();
    console.log('     card: ' + w + ' | pin: ' + pn.replace(/\s+/g, ' '));
    const now = bl.rest + (bl.pushed ? bl.push : 0);
    ok(/^sliding back/.test(w) === now < -0.005 || Math.abs(now) <= 0.005, 'the card says which way it moves (' + (now * 100).toFixed(1) + ' a year)');
    // the rows under it add up to it (item 989), to within the half point each is rounded by
    const parts = await p.evaluate(() => { const d = [...document.querySelectorAll('.dil')].find(x => x.offsetParent && x.querySelector('.billbar')); return d ? [...d.querySelectorAll('.sides .fig')].map(x => +x.textContent.replace('−', '-')) : []; });
    const sum = parts.reduce((x, y) => x + y, 0);
    ok(parts.length > 1 && Math.abs(sum - bl.rest * 100) <= 0.5 * parts.length + 1, 'each side\'s pull adds up to the pace: ' + parts.join(' ') + ' = ' + sum + ' against ' + (bl.rest * 100).toFixed(1));
    ok(/↓/.test(pn) === now < 0, 'the pin marks a bill that is sliding back, and only that');
    const m = w.match(/about (\d+) (month|year)/), says = /to pass$/.test(w) ? 1 : /^.*defeated in/.test(w) ? -1 : 0;
    const due = m ? +m[1] * (m[2] === 'year' ? 12 : 1) : 0;
    // play a year on: the bill moves as the card said it would, within what the sides drift in a year
    let last = bl, left = 0, sawMinus = false, gone = false;
    const year = Math.min(12, says ? due : 12), want = bl.progress + (bl.rest * year + (bl.pushed ? bl.push * Math.min(year, bl.left) : 0)) / 12;
    for (; left < year; left++) {
      const st = await month(); if (st.over || !st.bill) { gone = true; break; } last = st.bill;
      if (last.progress < -0.005) { const t = await pin(); sawMinus = true; if (!/−\d+%/.test(t)) { ok(false, 'the pin shows a bill below nought as below nought (progress ' + last.progress + ', pin ' + t.replace(/\s+/g, ' ') + ')'); break; } }
    }
    const end = await p.evaluate(l => { const s = window.__strata.frame().seat; return { bill: !!s.bill, on: (s.laws.find(x => x[0] === l) || [])[7] }; }, law[0]);
    if (gone) ok(due <= 14 && (says > 0 ? !!end.on : says < 0 ? !end.on : false), 'it left the table inside the year as the card said (' + (says > 0 ? 'passed' : 'defeated') + ', promised in ' + due + ' months)');
    else ok((last.progress - bl.progress) * (want - bl.progress) > 0 && Math.abs(last.progress - bl.progress) < 3 * Math.abs(want - bl.progress) + 0.05, 'a year on it has moved the way the card said, by no more than three times its pace (leagues gather as a bill is fought): ' + last.progress.toFixed(3) + ' against ' + want.toFixed(3) + (sawMinus ? ' (the pin showed it below nought)' : ''));
  }
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  console.log(fails ? 'bill: ' + fails + ' FAILED' : 'bill: all pass');
  process.exit(fails ? 1 : 0);
})();
