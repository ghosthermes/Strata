// Page test, items 499 to 509: the first screen again, after a second outside first-impressions
// review (16 Dec 2026, stills of 0.147.0). Run after `cargo run --release --bin strata -- game`:
//   node tools/page/firstlook2.js
// Checks: how a tooltip is worked is said on the first three tips and then no more, and never in
// a tip opened from another; a tip opened from a word inside another does not cover it; the
// figures in a row have a point between them; each lever says where it stands; the limit is said
// once and no row of the contradictions breaks over lines; Begin is the one filled button; in
// every realm's story a realm that held out is not said to have broken away. And Raven's cards of
// 16 Dec (507 to 509): the start card is set in two faces; a tip opens in a quiet line and is gold
// only when locked; the map modes open as a menu of our own, each with a swatch and a line.
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo#world=6963&era=160';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch(), errs = [];
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
  // ---- tooltips
  const words = ['food store', 'total product', 'treasury', 'food store', 'total product'], hints = [];
  for (const w of words) {
    await p.hover('#ticker .tt[data-t="' + w + '"]'); await p.waitForSelector('.tip', { timeout: 3000 });
    hints.push(await p.$$eval('.tip .hint', xs => xs.length));
    await p.keyboard.press('Escape'); await p.mouse.move(640, 500); await p.waitForTimeout(450);
  }
  check('how a tip works is said three times, then no more (' + hints.join('') + ')', hints.join('') === '11100', hints);
  await p.evaluate(() => localStorage.removeItem('strata-tips')); await p.reload(); await p.waitForSelector('#begin');
  await p.hover('#ticker .tt[data-t="food store"]'); await p.waitForSelector('.tip'); await p.waitForTimeout(1800);
  await p.hover('.tip .tt'); await p.waitForFunction(() => document.querySelectorAll('.tip').length === 2, null, { timeout: 3000 }).catch(() => {});
  const two = await p.$$eval('.tip', xs => xs.map(x => { const r = x.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom, x.querySelectorAll(':scope > .hint').length]; }));
  const apart = two.length === 2 && (two[1][0] >= two[0][2] || two[1][2] <= two[0][0] || two[1][1] >= two[0][3] || two[1][3] <= two[0][1]);
  check('a tip opened from a word in another stands clear of it', apart, two);
  check('and does not repeat how a tip works', two.length === 2 && two[1][4] === 0, two);
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.mouse.move(640, 500);
  // ---- the seat's figures, levers and contradictions
  // (item 966) the point goes before a figure, and the row hides it at a line's start, so that no line ends on one
  const seps = await p.$$eval('#card .hard .badges > *', xs => xs.map(x => [getComputedStyle(x, '::before').content, getComputedStyle(x, '::after').content]));
  const hid = await p.$eval('#card .hard .badges', e => { const c = getComputedStyle(e); return [parseFloat(c.marginLeft), c.clipPath, parseFloat(getComputedStyle(e.firstElementChild, '::before').width)]; });
  check('the seat\'s figures have a point between them (' + seps.length + ')', seps.length >= 5 && seps.slice(1).every(c => /·/.test(c[0])) && seps.every(c => !/·/.test(c[1])), seps);
  check('and no point shows at a line\'s start', hid[0] === -12 && hid[2] === 12 && / 11px\)$/.test(hid[1]), hid);
  const levers = await p.$$eval('#card .order .lv', xs => xs.map(x => [x.textContent, x.querySelector('.at').textContent]));
  check('each lever says where it stands (' + levers.map(l => l[0]).join(', ') + ')', levers.length >= 2 && levers.every(l => l[1].length > 1), levers);
  const rows = await p.$$eval('#card .feeds li .fig', xs => xs.map(x => x.getBoundingClientRect().height));
  const lim = await p.$eval('#card .order', x => (x.textContent.match(/its limit/g) || []).length);
  check('the limit is said once over the list, and no figure breaks over lines', lim >= 1 && rows.length >= 2 && rows.every(h => h < 30) && !(await p.$$eval('#card .feeds li', xs => xs.some(x => /of its limit/.test(x.textContent)))), [lim, rows]);
  const filled = await p.$$eval('#card .beginrow button, #card .pick button', xs => xs.map(x => [x.id, getComputedStyle(x).backgroundColor, getComputedStyle(document.body).color]));
  const begin = filled.find(f => f[0] === 'begin');
  check('Begin is the one filled button', !!begin && filled.filter(f => f[1] === begin[1]).length === 1, filled);
  // ---- every realm's story
  const n = +(await p.$eval('#card .who .muted', x => x.textContent)).match(/of (\d+)/)[1];
  let wrong = [], held = 0;
  for (let k = 0; k < n; k++) {
    for (const [label, text] of await p.$$eval('#card .story .tl li', xs => xs.map(x => [x.querySelector('.badge:nth-child(2)').textContent, x.querySelector('span:not(.badge)').textContent]))) {
      if (label === 'Broke away' && /^The .* became the /.test(text)) wrong.push(text);
      if (label === 'Held out') { held++; if (!/^When the .* held out for the old order as the /.test(text)) wrong.push(text); }
    }
    await p.click('#nextpol');
  }
  check('no realm that changed its order or held out is said to have broken away (' + held + ' held out)', wrong.length === 0, wrong);
  // ---- the decisions of 16 Dec: two faces on the card, a quiet tooltip, the map-mode menu (507 to 509)
  const faces = await p.evaluate(() => { const f = q => getComputedStyle(document.querySelector(q)).fontFamily.split(',')[0].replace(/"/g, ''); return [f('#card .eras .en'), f('#card .eras small'), f('#card .order .lbl'), f('#card h2')]; });
  check('on the start card era names take the screen face and small print the book face (' + faces.join(', ') + ')', faces[0] === faces[3] && faces[1] === 'Spectral' && faces[2] === 'Spectral', faces);
  await p.hover('#ticker .tt[data-t="food store"]'); await p.waitForSelector('.tip');
  const open = await p.$eval('.tip', x => [getComputedStyle(x).borderTopColor, getComputedStyle(x).borderTopStyle, x.classList.contains('locked')]);
  await p.waitForSelector('.tip.locked', { timeout: 4000 });
  const locked = await p.$eval('.tip', x => getComputedStyle(x).borderTopColor);
  check('a tip opens in a quiet solid line and takes its gold only when it locks', !open[2] && open[1] === 'solid' && open[0] !== locked, [open, locked]);
  await p.keyboard.press('Escape'); await p.mouse.move(640, 500);
  check('the map-mode button names the mode in force', /Mode of production/.test(await p.$eval('#modebtn', x => x.textContent)), null);
  await p.click('#modebtn');
  const menu = await p.$$eval('#modemenu [data-mode]', xs => xs.map(x => [x.dataset.mode, !!x.querySelector('.sw'), (x.querySelector('small') || { textContent: x.dataset.t || '' }).textContent.length, getComputedStyle(x.querySelector('.sw')).backgroundImage + getComputedStyle(x.querySelector('.sw')).backgroundColor]));
  check('its menu lists every mode with a swatch, and a line or a tip on what it shows (' + menu.length + ')', menu.length >= 13 && menu.every(m => m[1] && m[2] > 5) && new Set(menu.map(m => m[3])).size >= menu.length - 2, menu);
  const cols = await p.$$eval('#modemenu .col h4', xs => xs.map(x => x.textContent));
  check('in two named columns (' + cols.join(', ') + ')', cols.length === 2, cols);
  await p.click('#modemenu [data-mode="hunger"]');
  const after = await p.evaluate(() => [document.querySelector('#overlay').value, document.querySelector('#modemenu').hidden, document.querySelector('#modebtn').textContent, document.querySelector('#key').textContent]);
  check('picking a mode sets the map, shuts the menu and renames the button', after[0] === 'hunger' && after[1] && /Want/.test(after[2]) && /destitute/.test(after[3]), after);
  await p.click('#modebtn'); await p.keyboard.press('Escape');
  check('Escape shuts the menu', await p.$eval('#modemenu', x => x.hidden), null);
  await p.selectOption('#overlay', 'mode');
  check('a mode set elsewhere renames the button too', /Mode of production/.test(await p.$eval('#modebtn', x => x.textContent)), null);
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
