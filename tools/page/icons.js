// Page test, item 510: icons for resources and figures. Raven, 16 Dec 2026: "a major visual issue
// we are missing is icons to represent entire resources or stats. much like vic3 or ck3", "it
// would free up a lot of visual space, and a tooltip mouseover could explain an ambiguous icon".
// Run after `cargo run --release --bin strata -- game`:
//   node tools/page/icons.js
// Checks: every figure in the top row that has a mark shows it in place of its word; each mark
// carries its name for a screen reader and opens the figure's tooltip, whose heading shows the
// same mark beside the name; the top row is lower than a row of words over figures would be; the
// seat's figures on the start card lead with marks and each says in its title what it counts; a
// mark is one ink (it takes the colour of the text around it and brings no hue of its own).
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
  // ---- the start card
  const seat = await p.$$eval('.card.start .badge.ib', xs => xs.map(x => [x.querySelector('svg.ic') ? x.querySelector('svg.ic').dataset.ic : '', x.title, x.textContent.trim()]));
  check('the seat\'s figures lead with marks (' + seat.map(x => x[0]).join(', ') + ')', seat.length >= 5 && seat.every(x => x[0]), seat);
  check('each says in its title what it counts', seat.every(x => x[1].length > 8), seat.filter(x => x[1].length <= 8));
  check('and no longer spells the word beside the mark', !seat.some(x => /^(hunger|unrest|strain|food)\b/.test(x[2])), seat.map(x => x[2]));
  await p.click('#begin'); await p.waitForTimeout(1500);
  // ---- the top row
  const cells = await p.$$eval('#ticker .res', xs => xs.map(x => { const t = x.querySelector('.k .tt'), s = x.querySelector('.k svg.ic'); return { key: t ? t.dataset.t : '', ic: s ? s.dataset.ic : '', name: s ? s.getAttribute('aria-label') : '', words: x.querySelector('.k').textContent.trim(), size: s ? s.getBoundingClientRect().width : 0 }; }));
  const marked = cells.filter(c => c.ic);
  check('the top row\'s figures show marks (' + marked.length + ' of ' + cells.length + ')', marked.length >= 8, cells);
  check('a mark stands in place of its word, and carries its name', marked.every(c => c.words === '' && c.name && c.name.length > 2), marked);
  check('a mark is large enough to read (' + (marked[0] || {}).size + 'px)', marked.every(c => c.size >= 18), marked.map(c => c.size));
  check('no two figures share a mark', new Set(marked.map(c => c.ic)).size === marked.length, marked.map(c => c.ic));
  const h = await p.$eval('#ticker', x => x.getBoundingClientRect().height);
  check('the top row is lower for it (' + Math.round(h) + 'px, was 79)', h < 70, h);
  const ink = await p.$$eval('#ticker .k svg.ic', xs => xs.map(s => [getComputedStyle(s).fill, getComputedStyle(s.parentNode).color]));
  check('a mark is one ink, the ink of its place', ink.every(x => x[0] === x[1]), ink);
  // ---- the tooltip names the mark
  const heads = [];
  for (const c of marked.slice(0, 4)) {
    await p.hover('#ticker .tt[data-t="' + c.key + '"]'); await p.waitForSelector('.tip', { timeout: 3000 });
    heads.push(await p.$eval('.tip h4', x => [x.textContent.trim(), x.querySelector('svg.ic') ? x.querySelector('svg.ic').dataset.ic : '']));
    await p.keyboard.press('Escape'); await p.mouse.move(640, 500); await p.waitForTimeout(450);
  }
  check('hovering a mark opens its tooltip, headed by the mark and its name (' + heads.map(x => x[0]).join(', ') + ')', heads.length === 4 && heads.every((x, i) => x[0].length > 2 && x[1] === marked[i].ic), heads);
  // ---- the keyboard reaches a mark
  const tab = await p.$eval('#ticker .tt.ikon', x => x.tabIndex);
  check('a mark can be reached by the keyboard', tab === 0, tab);
  check('no page errors', errs.length === 0, errs);
  await b.close(); process.exit(failed ? 1 : 0);
})();
