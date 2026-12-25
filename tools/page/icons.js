// Page test, item 513: icons for resources and figures. Raven, 16 Dec 2026: "a major visual issue
// we are missing is icons to represent entire resources or stats. much like vic3 or ck3", "it
// would free up a lot of visual space, and a tooltip mouseover could explain an ambiguous icon".
// Run after `cargo run --release --bin strata -- game`:
//   node tools/page/icons.js
// Checks: every figure in the top row that has a mark shows it in place of its word; each mark
// carries its name for a screen reader and opens the figure's tooltip, whose heading shows the
// same mark beside the name; the top row is lower than a row of words over figures would be; the
// seat's figures on the start card lead with marks and each says in its title what it counts; a
// mark is one ink (it takes the colour of the text around it and brings no hue of its own). And the
// second set (22 Dec): every good, class and lever has a mark, all different, all on the grid.
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo#world=6963&era=160&seat=29';   // (a seat under capital: it answers all thirteen questions of law)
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
  // ---- the second set: every good, class and lever of the game has a mark of its own
  const second = await p.evaluate(() => {
    const I = window.strataIcons, ICONS = I.marks();
    const goods = I.goods().map(g => [g, I.goodIcon(g)]), classes = I.classes().map(c => [c, I.classIcon(c)]), levers = I.levers().map(l => [l, I.leverIcon(l)]);
    const d = x => (x.match(/ d="([^"]+)"/) || [])[1] || "", seen = {}, same = [];
    goods.concat(classes, levers).forEach(([k, v]) => { const key = d(v); if (seen[key]) same.push([seen[key], k]); else seen[key] = k; });
    return { goods: goods.filter(x => !x[1]).map(x => x[0]), classes: classes.filter(x => !x[1]).map(x => x[0]), levers: levers.filter(x => !x[1]).map(x => x[0]), n: goods.length + classes.length + levers.length, same,
      rows: Object.keys(ICONS).filter(k => ICONS[k].length !== 11 || ICONS[k].some(r => r.length !== 11 || /[^X.]/.test(r))), byIndex: I.goodIcon(0) === I.goodIcon(I.goods()[0]) && I.classIcon(0) === I.classIcon(I.classes()[0]), none: I.goodIcon("no such good") + I.classIcon("nobody") + I.leverIcon("No lever") };
  });
  check('every good has a mark', second.goods.length === 0, second.goods);
  check('every class has a mark', second.classes.length === 0, second.classes);
  check('every lever has a mark', second.levers.length === 0, second.levers);
  check('no two of the ' + second.n + ' share a drawing', second.same.length === 0, second.same);
  check('every mark is drawn on the 11 by 11 grid', second.rows.length === 0, second.rows);
  check('a mark is found by index as by name, and a thing without one gives nothing', second.byIndex && second.none === '', second);
  // ---- the third set: the laws' questions and the buildings
  const third = await p.evaluate(() => { const I = window.strataIcons, F = window.__strata.frame(); const groups = [...new Set((F.seat.laws || []).map(l => l[10]).filter(Boolean))], works = ["Farm", "Fuel works", "Mine", "Weaving mill", "Forge", "Arsenal", "Atelier", "Archive", "Granary", "Road", "Port", "Workshop quarter", "School", "Fort", "Waterworks"]; return { groups: groups.length, nolaw: groups.filter(g => !I.lawIcon(g)), noworks: works.filter(w => !I.worksIcon(w)) }; });
  check('every question the laws answer has a mark (' + third.groups + ')', third.groups >= 8 && third.nolaw.length === 0, third.nolaw);
  check('every building has a mark', third.noworks.length === 0, third.noworks);
  // ---- item 725: plates, marks with depth
  const pl = await p.evaluate(() => { const I = window.strataIcons, works = ["Farm", "Fuel works", "Mine", "Weaving mill", "Forge", "Arsenal", "Atelier", "Archive", "Granary", "Road", "Port", "Workshop quarter", "School", "Fort", "Waterworks"], P = I.plates();
    const all = works.map(w => [w, I.worksPlate(w)]).concat(I.goods().map(g => [g, I.goodPlate(g)]), I.classes().map(c => [c, I.classPlate(c)]));
    return { n: all.length, none: all.filter(x => !x[1]).map(x => x[0]), grid: Object.keys(P).filter(k => P[k][2].length !== 15 || P[k][2].some(r => r.length !== 15 || /[^XABW.]/.test(r))), unnamed: Object.keys(P).filter(k => [...new Set(P[k][2].join("").replace(/[.W]/g, ""))].some(c => !P[k][0][c])),
      literal: all.filter(x => /#(?!fff\b|000\b)[0-9a-f]{3,6}/i.test(x[1]) || !/var\(--/.test(x[1])).map(x => x[0]), tones: all.map(x => new Set(x[1].match(/fill:[^"]+/g) || []).size), same: all.length - new Set(all.map(x => x[1].replace(/data-pl="[^"]*"/, ""))).size, gone: I.plate("no such thing"), named: /role="img" aria-label="Farm"/.test(I.worksPlate("Farm", "Farm")) };
  });
  check('every building, good and class has a plate (' + pl.n + ')', pl.n === 33 && pl.none.length === 0, pl.none);
  check('every plate is drawn on the 15 by 15 grid in named materials', pl.grid.length === 0 && pl.unnamed.length === 0, [pl.grid, pl.unnamed]);
  check('a plate\'s colours are all mixed from the theme\'s palette', pl.literal.length === 0, pl.literal);
  check('a plate has light and shade (at least six tones each)', Math.min(...pl.tones) >= 6, pl.tones);
  check('no two plates are the same, a thing without one gives nothing, and a plate can carry its name', pl.same === 0 && pl.gone === '' && pl.named, pl);
  await p.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<div id="pltest" style="position:fixed;left:0;top:0;z-index:99999">' + window.strataIcons.worksPlate('Farm') + '</div>'));
  const box = await p.$eval('#pltest svg.pl', x => { const r = x.getBoundingClientRect(), paths = [...x.querySelectorAll('path')].map(q => getComputedStyle(q).fill); return { w: r.width, h: r.height, fills: new Set(paths).size, clear: paths.filter(f => f === 'none' || f === 'rgb(0, 0, 0)').length }; });
  check('a plate paints in the page: square, in several colours the browser resolved', box.w === box.h && box.w >= 19 && box.fills >= 6 && box.clear === 0, box);
  // ---- items 741, 742: a plate is painted, and boils only under the pointer
  const rest = await p.$eval('#pltest svg.pl', x => [0, 1, 2].map(i => { const g = x.querySelector('.bo' + i); return g ? [getComputedStyle(g).visibility, getComputedStyle(g).animationName, g.querySelectorAll('path').length, g.innerHTML.length] : null; }));
  check('a plate is drawn three ways, and at rest shows one and holds still', rest.every(Boolean) && rest[0][0] === 'visible' && rest[1][0] === 'hidden' && rest[2][0] === 'hidden' && rest.every(r => r[1] === 'none' && r[2] >= 3), rest);
  check('the three differ (the ragged edge and the lost line are drawn afresh)', new Set(await p.$eval('#pltest svg.pl', x => [0, 1, 2].map(i => x.querySelector('.bo' + i).innerHTML))).size === 3, rest.map(r => r && r[3]));
  await p.hover('#pltest svg.pl'); await p.waitForTimeout(150);
  const hov = await p.$eval('#pltest svg.pl', x => [0, 1, 2].map(i => getComputedStyle(x.querySelector('.bo' + i)).animationName));
  check('under the pointer it boils', hov.join() === 'plboil0,plboil1,plboil2', hov);
  await p.evaluate(() => document.body.classList.add('calm')); await p.waitForTimeout(80);
  const calm = await p.$eval('#pltest svg.pl', x => [0, 1, 2].map(i => getComputedStyle(x.querySelector('.bo' + i)).animationName));
  check('and Calm motion stops it', calm.every(a => a === 'none'), calm);
  await p.evaluate(() => document.body.classList.remove('calm')); await p.mouse.move(700, 500);
  const twice = await p.evaluate(() => { const I = window.strataIcons; return I.plate('Forge') === I.plate('Forge') && I.plate('Forge').length; });
  check('a plate is the same every time it is drawn (no chance but its own name\'s)', twice > 500, twice);
  // ---- the fire mouths (for the firebox effect, items 735 to 739)
  const fire = await p.evaluate(() => { const I = window.strataIcons, P = I.plates(); return ["Forge", "Weaving mill", "Workshop quarter", "Farm"].map(w => { const f = I.fire(w), a = (I.worksPlate(w).match(/data-fire="([^"]+)"/) || [])[1] || ""; if (!f) return [w, null, a];
    let dark = 0, n = 0; for (let y = f[1]; y < f[1] + f[3]; y++) for (let x = f[0]; x < f[0] + f[2]; x++) { n++; if ((P[w][2][y - 2] || "")[x - 2] === "W") dark++; } return [w, f, a, dark, n]; }); });
  check('the forge, the mill and the workshops say where their fire mouth is, and it is a dark opening in the drawing', fire.slice(0, 3).every(f => f[1] && f[2] === f[1].join(' ') && f[3] === f[4] && f[4] >= 4), fire);
  check('a works that burns nothing has no mouth', fire[3][1] === null && fire[3][2] === '', fire[3]);
  await p.evaluate(() => document.getElementById('pltest').remove());
  // ---- item 525: what a good is made from and goes into
  const chain = await p.evaluate(() => { const I = window.strataIcons, C = I.chain(); return { missing: I.goods().filter(g => !C[g]), loose: Object.keys(C).filter(k => C[k].from.concat(C[k].into).some(x => !C[x])), unsaid: Object.keys(C).filter(k => !(C[k].from.length || C[k].of) || !C[k].to), marks: I.goods().map(g => (I.chainMarks(g).match(/<svg/g) || []).length), tools: I.chainHTML('good:tools'), other: I.chainHTML('treasury') }; });
  check('every good says what it is made from and what it goes into', !chain.missing.length && !chain.loose.length && !chain.unsaid.length, chain);
  check('tools are made from ore and fuel, and the methods\' draws are the engine\'s own figures', /Made from[\s\S]*good:ore[\s\S]*good:fuel[\s\S]*Goes into/.test(chain.tools) && /<b>0\.\d+<\/b>/.test(chain.tools), chain.tools);
  check('a figure that is no good has no such lines', chain.other === '', chain.other);
  check('the row of marks shows a good between what it eats and what eats it (' + chain.marks.join('') + ')', chain.marks[4] === 3 && chain.marks[1] === 3 && chain.marks[0] === 0, chain.marks);
  await p.evaluate(() => window.strataPanel.open('realm', 'market')); await p.waitForSelector('table.goods .tt[data-t="good:tools"]', { timeout: 5000 });
  const gi = await p.$$eval('table.goods td.gi', xs => xs.map(x => x.querySelector('svg.ic') ? x.querySelector('svg.ic').dataset.ic : x.textContent));
  check('the market\'s table shows each good\'s own mark', gi.length >= 8 && gi.slice(0, 8).every(x => /^(good:|food store|tools)/.test(x)), gi);
  await p.hover('table.goods .tt[data-t="good:tools"]'); await p.waitForSelector('.tip .chain', { timeout: 3000 });
  const tip = await p.$eval('.tip', x => ({ rows: x.querySelectorAll('.chrow').length, head: !!x.querySelector('h4 svg.ic'), linked: [...x.querySelectorAll('.chain .tt')].map(t => t.dataset.t) }));
  check('a good\'s tooltip carries the two lines, and the goods in them open their own', tip.rows === 2 && tip.head && tip.linked.join() === 'good:ore,good:fuel', tip);
  await p.keyboard.press('Escape'); await p.evaluate(() => window.strataPanel.close());
  check('no page errors', errs.length === 0, errs);
  await b.close(); process.exit(failed ? 1 : 0);
})();
