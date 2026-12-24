// Page test: the ground's map modes and the tile card (M8 slice 2). Thesis: each mode is a picture
// of one thing the ground knows, and the tile under the pointer says it in figures. Counter: a mode
// can draw nothing, show a key that is cut off, or move the page as its key grows, and a card can
// quote the generator's working numbers as if they were facts of the place (over the sea the rain
// figure is the air's wetness). Synthesis: switch every mode on a new game and check that the map
// changes, the box holds still (rule 388), the key fits, and the card reads right over land and sea.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/ground.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo&bench';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('#begin'); await p.waitForTimeout(600);
  const ground = await p.$$eval('#overlay option[data-ground]', os => os.map(o => o.value));
  const realms = await p.$$eval('#overlay option:not([data-ground])', os => os.map(o => o.value));
  ok(ground.length === 8 && realms.includes('terrain'), `terrain and eight more ground modes in the menu (${ground.join(', ')})`);
  ground.unshift('terrain'); realms.splice(realms.indexOf('terrain'), 1);
  const box = await p.$eval('#map', c => { const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  // what the map shows, as the screen has it (the ground and the marks are drawn on separate canvases)
  const print = async () => (await p.screenshot({ clip: { x: box.x, y: box.y, width: box.w, height: box.h } })).toString('base64');
  const prints = new Map(), heights = new Set(), cut = [];
  for (const m of [...realms, ...ground]) {
    await p.selectOption('#overlay', m); await p.waitForTimeout(300);
    prints.set(m, await print());
    const [h, over] = await p.evaluate(() => { const k = document.getElementById('key'); return [Math.round(document.getElementById('map').getBoundingClientRect().height), [...k.children].some(s => s.querySelector('i') && s.getBoundingClientRect().bottom > k.getBoundingClientRect().bottom + 1)]; });
    heights.add(h); if (over && ground.includes(m)) cut.push(m);
  }
  ok(heights.size === 1, `the map box holds still whatever the mode (heights ${[...heights].join(', ')})`);
  ok(cut.length === 0, 'every ground mode\'s key fits' + (cut.length ? ': cut off in ' + cut.join(', ') : ''));
  const same = ground.filter(m => m !== 'terrain' && prints.get(m) === prints.get('terrain'));
  ok(same.length === 0, 'every ground mode draws something other than the terrain' + (same.length ? ': not ' + same.join(', ') : ''));
  // the tile card, over land and over the sea
  await p.selectOption('#overlay', 'fertility'); await p.waitForTimeout(300);
  const cards = { land: null, sea: null };
  for (let gy = 0.1; gy < 0.95 && !(cards.land && cards.sea); gy += 0.07) for (let gx = 0.05; gx < 0.95 && !(cards.land && cards.sea); gx += 0.07) {
    await p.mouse.move(box.x + box.w * gx, box.y + box.h * gy); await p.waitForTimeout(60);
    const c = await p.$eval('#maptip', t => t.hidden ? null : { head: t.querySelector('b') && t.querySelector('b').innerText, rows: [...t.querySelectorAll('dl.tile dt')].map(d => [d.innerText, d.nextElementSibling.innerText]) });
    if (!c || !c.rows.length) continue;
    const k = c.head === 'Open sea' ? 'sea' : 'land';
    if (!cards[k]) cards[k] = c;
  }
  const row = (c, n) => (c.rows.find(r => r[0] === n) || [])[1];
  ok(!!cards.land, 'a land tile shows a tile card' + (cards.land ? ` (${cards.land.head}: ${cards.land.rows.map(r => r[0]).join(', ')})` : ''));
  if (cards.land) {
    ok(/^\d+\.\d°[NS] \d+\.\d°[EW]$/.test(row(cards.land, 'Where') || ''), `the card says where (${row(cards.land, 'Where')})`);
    ok(/^[\d,]+ m$/.test(row(cards.land, 'Height') || ''), `the card gives a land tile's height (${row(cards.land, 'Height')})`);
    ok(/ mm a year/.test(row(cards.land, 'Rain') || ''), `the card gives a land tile's rain (${row(cards.land, 'Rain')})`);
    ok(/^\d+ of 100$/.test(row(cards.land, 'Fertility') || ''), `the card gives a land tile's fertility (${row(cards.land, 'Fertility')})`);
  }
  ok(!!cards.sea, 'a sea tile shows a tile card too');
  if (cards.sea) {
    ok(/^[\d,]+ m$/.test(row(cards.sea, 'Depth') || ''), `the card gives the sea's depth (${row(cards.sea, 'Depth')})`);
    ok(row(cards.sea, 'Rain') === undefined, 'no rain figure over the sea (the generator keeps the air\'s wetness there)');
  }
  // in a realm mode the realm's tooltip is back, with one line of its ground
  await p.selectOption('#overlay', 'realm'); await p.waitForTimeout(300);
  let tip = null;
  for (let gy = 0.1; gy < 0.95 && !tip; gy += 0.07) for (let gx = 0.05; gx < 0.95 && !tip; gx += 0.07) {
    await p.mouse.move(box.x + box.w * gx, box.y + box.h * gy); await p.waitForTimeout(60);
    tip = await p.$eval('#maptip', t => t.hidden ? null : { card: !!t.querySelector('dl.tile'), ground: (t.querySelector('.gl') || {}).innerText || '' });
  }
  ok(!!tip && !tip.card && / m · /.test(tip.ground), 'in a realm mode the tooltip is the realm\'s, with a line of its ground' + (tip ? ` (${tip.ground})` : ''));
  // a region's overview shows its ground: room for the three trades the ground limits, the
  // harvest and the heating against the mean, the growing months, the coldest month (0.99.0)
  await p.evaluate(() => strataPanel.open('region')); await p.waitForTimeout(400);
  const box3 = await p.$$eval('#pane-region h3', hs => { const h = hs.find(x => x.textContent.startsWith('The ground')); return h ? [...h.parentElement.querySelectorAll('.stats > div')].map(d => d.innerText.replace(/\s+/g, ' ')) : null; });
  ok(!!box3 && box3.length === 7 && /^\d+ room for farms$/.test(box3[0]) && /^×\d\.\d\d harvest$/.test(box3[3]) && /^-?\d+ °C coldest month$/.test(box3[6]), 'a region\'s overview shows its ground' + (box3 ? ` (${box3.join('; ')})` : ''));
  // item 976: no land of a region is drawn as water, and only some of the smallest streams are drawn
  const shore = await p.evaluate(() => STRATA_BENCH.shore());
  ok(shore.wet === 0, `every tile of a region is drawn as land or lake (${shore.wet} as sea)`);
  ok(shore.drawn > 0.2 * shore.all && shore.drawn < 0.9 * shore.all, `a share of the smallest streams is drawn (${shore.drawn} of ${shore.all} tiles)`);
  // items 977 and 979: your land has its line whatever is picked, its ink is read, and names stand clear
  const mine = await p.evaluate(async () => { const B = STRATA_BENCH; B.projSet(''); B.look(B.seatTile(), 4); await new Promise(r => setTimeout(r, 900)); return { own: B.ownLine(), names: B.lettered(), ink: B.inkOf('rgb(235, 219, 178)') }; });
  ok(mine.own.line && mine.own.lands >= 1, `your realm is outlined (${mine.own.lands} regions)`);
  ok(mine.ink.join() === '235,219,178', `an ink given as rgb() is read as that ink (${mine.ink.join(', ')})`);
  ok(mine.names[0] >= 1 && mine.names[1] >= 1 && mine.names[2] * 3 <= mine.names[0], `near, realms and regions are both lettered (${mine.names[0]} and ${mine.names[1]}), few names over a town or a flag (${mine.names[2]})`);
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
