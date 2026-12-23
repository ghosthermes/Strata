// Item 544, slice 1: under each class on the Classes page stands the gap inside it (its richest
// tenth over its poorest), with the three figures it is read from, and the word explains itself.
//   node tools/page/gap.js [shot-prefix]
const { chromium } = require('playwright');
const path = require('path');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench#world=77&era=160';
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: process.argv[2] ? 2 : 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('#begin'); await p.waitForTimeout(800);
  await p.evaluate(() => { const t = document.querySelector('#tut-off, [data-tut-off]'); if (t) t.click(); });
  await p.evaluate(() => strataPanel.open('realm')); await p.waitForTimeout(250);
  const sub = await p.$('[data-rail="realm:classes"]'); if (sub) await sub.click(); await p.waitForTimeout(500);
  const cls = await p.evaluate(() => window.__strata.frame().cls);
  ok(cls.length >= 2 && cls.every(c => Array.isArray(c[9]) && c[9].length === 3), `the frame gives each of ${cls.length} classes its three tenths`);
  ok(cls.every(c => c[9][0] <= c[9][1] + 1e-9 && c[9][1] <= c[9][2] + 1e-9), 'poorest tenth, middle and richest tenth stand in order');
  ok(cls.every(c => c[9][0] <= c[2] + 0.011 && c[9][2] >= c[2] - 0.011), 'the mean lies between the two ends');
  const rows = await p.$$eval('#pane-realm .stratum .gaprow', xs => xs.map(x => ({ gap: +x.dataset.gap, text: x.innerText.replace(/\s+/g, ' ') })));
  ok(rows.length === cls.length, `every class on the page carries its gap (${rows.length} of ${cls.length})`);
  ok(rows.every(r => r.gap >= 1 && /poorest tenth/.test(r.text) && /richest tenth/.test(r.text)), `figures first: ${rows.map(r => r.gap + '×').join(', ')}`);
  // slice 2: what parts or closes each class's incomes is named in badges under its gap
  const by = cls.map(c => c[10] || []);
  ok(by.every(Array.isArray), 'the frame gives each class what moves its gap');
  const badges = await p.$$eval('#pane-realm .gapby .badge', xs => xs.map(x => x.innerText.trim()));
  ok(badges.length === by.reduce((a, x) => a + x.length, 0), `each cause is a badge (${badges.join(', ') || 'none at work'})`);
  // slice 3: a class far enough apart is shown as split, toward the class above it
  ok(cls.every(c => typeof c[11] === 'number' && c[11] >= 0 && c[11] <= 0.5 && Number.isInteger(c[12])), `the frame gives each class its split (${cls.map(c => c[11]).join(', ')})`);
  const splits = await p.$$eval('#pane-realm .gapsplit', xs => xs.map(x => x.innerText.replace(/\s+/g, ' ')));
  ok(splits.length === cls.filter(c => c[11] >= 0.02 && c[12] >= 0).length, `a split class says so (${splits.length ? splits[0] : 'none split here'})`);
  const word = p.locator('#pane-realm .gaprow .tt[data-t="class gap"]').first();
  ok(await word.count() === 1, 'the word is a glossary term');
  await word.scrollIntoViewIfNeeded();
  if (process.argv[2]) { await p.evaluate(() => document.querySelector('#pane-realm .gaprow').closest('.strata').scrollIntoView()); await p.waitForTimeout(300); await p.screenshot({ path: process.argv[2] + '-classes.png' }); }
  await word.hover({ force: true });
  await p.waitForFunction(() => [...document.querySelectorAll('.tip')].some(t => /richest tenth of a class/.test(t.innerText)), null, { timeout: 4000 }).catch(() => {});
  ok(await p.evaluate(() => [...document.querySelectorAll('.tip')].some(t => /richest tenth of a class/.test(t.innerText))), 'and explains itself on hover');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close(); process.exit(fails ? 1 : 0);
})();
