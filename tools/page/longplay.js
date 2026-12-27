// Page test: the fixes from Raven's long play of 17 Dec 2026 (items 516 to 523). A loading plate
// stands until the first screen is drawn; a card over the game stops its clock; a pause shows the
// world as it stands that day; every explanation opens in the game's own tip window, at the top
// speed too; the map's views letter their own lands and lead the pointer's box; the update list
// runs newest first; a war that ends stops the clock on a card that says how.
//   node tools/page/longplay.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '#world=7&era=160' + require('./recorded-balance.js');
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('strata-tips', '9'); } catch (e) {} document.addEventListener('DOMContentLoaded', () => { const l = document.getElementById('loading'); window.__plate = l ? [!l.hidden, l.innerText] : null; }); });
  await p.goto(PAGE); await p.waitForSelector('#begin'); await p.waitForTimeout(300);
  const S = f => p.evaluate(f);
  const shut = () => S(() => { const c = document.querySelector('#card'); if (!c.hidden) { const o = c.querySelector('[data-opt]:not([disabled])'); if (o) o.click(); c.hidden = true; } });
  const running = () => p.$eval('#clock', c => c.dataset.run === '1');

  // ---- the loading plate (522)
  const plate = await S(() => window.__plate);
  check('a loading plate stands before the first screen', !!plate && plate[0] && /STRATA/.test(plate[1]), plate);
  check('and is gone once the first screen is drawn', await p.$eval('#loading', l => l.hidden), null);

  await p.click('#begin'); await p.waitForTimeout(300); await shut();

  // ---- the update list, newest first (521)
  await p.click('#menubtn'); await p.waitForTimeout(200);
  await p.click('#m-about'); await p.waitForTimeout(200);
  const vers = await p.$$eval('#card li', ls => ls.map(l => (l.innerText.match(/^New in (\d+(?:\.\d+)*)/) || [])[1]).filter(Boolean));
  const num = v => v.split('.').reduce((a, x, i) => a + (+x) / Math.pow(1000, i), 0);
  check('the update list runs newest first (' + vers.length + ' versions)', vers.length > 20 && vers.every((v, i) => !i || num(vers[i - 1]) > num(v)), vers.slice(0, 6));
  await S(() => { document.querySelector('#card').hidden = true; });

  // ---- a card over the game stops its clock (516)
  await p.click('#play'); await p.waitForTimeout(200);
  check('the clock runs', await running(), null);
  await p.click('#menubtn'); await p.waitForTimeout(200);
  check('the menu stops the clock', !(await running()), null);
  await S(() => { document.querySelector('#card').hidden = true; });

  // ---- a pause shows the day's world (516): what is on the frame is what the engine holds
  await p.keyboard.press('4'); await p.click('#play');
  let stale = 0, tried = 0;
  for (let i = 0; i < 6; i++) {
    await p.waitForTimeout(260 + i * 37);
    if (!(await running())) { await shut(); await p.click('#play'); continue; }
    await p.click('#play'); await p.waitForTimeout(80);
    const before = await S(() => JSON.stringify(window.__strata.frame().r));
    await S(() => window.__strata.declare(-1));
    const after = await S(() => JSON.stringify(window.__strata.frame().r));
    tried++; if (before !== after) stale++;
    await shut(); await p.click('#play');
  }
  if (await running()) await p.click('#play');
  check('a pause leaves no stale figures (' + tried + ' pauses)', tried >= 3 && stale === 0, { tried, stale });
  await shut();

  // ---- every explanation in the one window (518)
  await p.hover('#clock'); await p.waitForTimeout(500);
  let tip = await S(() => { const t = document.querySelector('.tip'); return t ? [t.querySelector('h4') ? t.querySelector('h4').innerText : '', t.innerText, document.querySelector('#clock').hasAttribute('title')] : null; });
  check("a control's own note opens in the tip window", !!tip && tip[0] === 'The clock' && /Space pauses/.test(tip[1]) && tip[2] === false, tip);
  await p.mouse.move(700, 500); await p.waitForTimeout(500);
  // at the top speed the pane is drawn again inside a tip's wait: the tip must still open, by its word
  await p.evaluate(() => strataPanel.open('realm')); await p.waitForTimeout(200);
  await p.keyboard.press('5'); await p.click('#play');
  let opened = 0, placed = 0, tries = 0;
  for (let i = 0; i < 9 && tries < 4; i++) {
    if (!(await running())) { await shut(); await p.click('#play'); await p.waitForTimeout(100); }
    // (the words are read in one go: at this speed the pane is replaced several times a second)
    const boxes = await S(() => [...document.querySelectorAll('#pane-realm .tt')].map(e => e.getBoundingClientRect()).filter(r => r.width > 0 && r.top > 130 && r.bottom < 850).slice(0, 8).map(r => ({ x: r.x, y: r.y, width: r.width, height: r.height })));
    const wordAt = bx => S(`(() => { const e = document.elementFromPoint(${bx.x + bx.width / 2}, ${bx.y + bx.height / 2}), t = e && e.closest ? e.closest('.tt') : null; return t ? t.dataset.t : null; })()`);
    if (!boxes.length) break;
    const bb = boxes[Math.min(i, boxes.length - 1)];
    await p.mouse.move(5, 300); await p.waitForTimeout(450);
    await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2, { steps: 3 });
    const w0 = await wordAt(bb); await p.waitForTimeout(900); const w1 = await wordAt(bb);
    // (a probe counts when its word stood under the pointer throughout: the page may move on, and a card may cover it)
    if (!w0 || w0 !== w1 || !(await p.$eval('#card', c => c.hidden))) continue;
    tries++;
    const at = await S(() => { const t = document.querySelector('.tip'); if (!t) return null; const r = t.getBoundingClientRect(); return [r.left, r.top]; });
    if (at) { opened++; if (Math.hypot(at[0] - bb.x, at[1] - bb.y) < 500 && at[1] > 30) placed++; }
  }
  if (await running()) await p.click('#play');
  check('tips open at the top speed (' + opened + ' of ' + tries + ')', tries >= 2 && opened === tries && placed === opened, { tries, opened, placed });
  await p.mouse.move(5, 300); await p.waitForTimeout(500); await shut(); await p.keyboard.press('3');

  // ---- the map's views (519, 520)
  const setView = m => S(`(() => { const o = document.querySelector('#overlay'); o.value = '${m}'; o.onchange(); })()`);
  await setView('unrest'); await p.waitForTimeout(300);
  const lands = await S(() => (window.__strata.lands() || []).map(l => l.name));
  check('the unrest view letters its own lands (' + lands.length + ')', lands.length > 2 && lands.every(n => /^(QUIET|RESTLESS|ANGRY|NEAR RISING) \d+%$/.test(n)), lands.slice(0, 5));
  await setView('mode'); await p.waitForTimeout(200);
  const orders = await S(() => (window.__strata.lands() || []).map(l => l.name));
  check('the mode view letters the orders', orders.length > 1 && orders.every(n => /^(TRIBUTARY|CAPITALIST|COMMUNAL|DIRECTORATE|COLLAPSED)$/.test(n)), orders.slice(0, 5));
  await setView('realm'); await p.waitForTimeout(200);
  check('the home view keeps the realms\' names', await S(() => window.__strata.lands() === null), null);
  // (a page of politics lies over the whole map since item 557: shut it to reach the map)
  await p.evaluate(() => window.strataPanel.close()); await p.waitForTimeout(200);
  await setView('hunger'); await p.waitForTimeout(300);
  const box = await (await p.$('#map')).boundingBox();
  let line = '';
  for (let i = 0; i < 40 && !/Want/.test(line); i++) { await p.mouse.move(box.x + box.width * (0.15 + 0.02 * i), box.y + box.height * (0.3 + 0.011 * i)); await p.waitForTimeout(40); line = await p.$eval('#maptip', t => t.hidden ? '' : t.innerText); }
  check("the pointer's box leads with the view", /Want \d+% · (Provided|Short|In want|Destitute)/.test(line), line);
  await p.hover('#modebtn'); await p.waitForTimeout(500);
  tip = await S(() => { const t = document.querySelector('.tip'); return t ? t.innerText : null; });
  check("the view's button explains the view in force", !!tip && /^Want/.test(tip) && /do not have enough to live on/.test(tip), tip);
  await p.click('#modebtn'); await p.waitForTimeout(200);
  const row = await p.$('#modemenu [data-mode="strain"]'); await row.hover(); await p.waitForTimeout(500);
  tip = await S(() => { const t = document.querySelector('.tip'); return t ? t.innerText : null; });
  check('each row of the menu explains its view', !!tip && /^Strain/.test(tip) && /breaking/.test(tip), tip);
  await p.keyboard.press('Escape'); await setView('realm'); await p.mouse.move(5, 300); await p.waitForTimeout(400);

  // ---- how a war ended (517)
  const th = await S(() => (window.__strata.frame().threat || []).map(t => t[0]));
  let k = -1; for (const q of th) { k = await S(`window.__strata.declare(${q})`); if (k >= 0) break; }
  let war = null, signed = false;
  for (let i = 0; i < 60 && k >= 0 && !signed; i++) {
    await S(() => window.__strata.month()); await shut();
    war = await S(() => { const f = window.__strata.frame(), wi = (f.wars || []).findIndex(w => w.mine); return wi < 0 ? null : { wi, crisis: f.wars[wi].crisis, age: f.wars[wi].age }; });
    if (!war) break;
    if (!(war.crisis > 0) && war.age > 0.3) for (const t of [0, 1, 2]) { if (await S(`window.__strata.peace(${war.wi}, ${t})`)) { signed = true; break; } }
  }
  await p.waitForTimeout(300);
  let card = await p.$eval('#card', c => c.hidden ? '' : c.innerText);
  if (!signed && war) { await S(() => window.__strata.warEnd()); await p.waitForTimeout(200); card = await p.$eval('#card', c => c.hidden ? '' : c.innerText); }
  check('a war fought', !!war || signed, { k, war });
  check('a war that ends stops the clock on a card that says how', /Peace with the /.test(card) && /Will to fight, yours/.test(card) && /Lasted\s+\d+ month/.test(card) && /Dead, theirs/.test(card) && !(await running()), card.slice(0, 400));
  if (signed) check('and says who signed', /They signed your terms|You took their offer/.test(card), card.slice(0, 200));
  // ---- a play log by hand (524): the menu packs the run into a code the reader unpacks
  await S(() => { document.querySelector('#card').hidden = true; });
  await p.click('#menubtn'); await p.waitForTimeout(200); await p.click('#m-log'); await p.waitForTimeout(500);
  const code = await p.$eval('#plogcode', t => t.value).catch(() => '');
  let read = '';
  try { read = require('child_process').execFileSync('node', [path.resolve(__dirname, '../playlog-read.js'), code], { encoding: 'utf8' }); } catch (e) { read = 'reader failed: ' + e.message; }
  check('the play log is packed into a code', /^STRATALOG[01]\.[A-Za-z0-9_-]+$/.test(code), code.slice(0, 60));
  check('and the reader unpacks it', /^run \S+ \| v \d/.test(read) && /save code: \d+ characters/.test(read), read.slice(0, 300));
  // a phone-width window is told the game is drawn for a desk (530); a desk never sees the note
  const shown = () => p.$eval('#deskonly', e => getComputedStyle(e).display !== 'none');
  const wide = await shown();
  await p.setViewportSize({ width: 390, height: 780 }); await p.waitForTimeout(150);
  const narrow = await shown();
  await p.click('#deskonly button'); const closed = await shown();
  check('a phone-width window says best on desktop, and a desk does not', !wide && narrow && !closed, { wide, narrow, closed });
  check('no script errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
