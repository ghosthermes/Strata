// Page test, items 478 to 490: the first screen, after an outside first-impressions review of
// 0.145.0 (16 Dec 2026). Run after `cargo run --release --bin strata -- game`:
//   node tools/page/firstlook.js
// Checks: no play log is written until the player says yes on the card, and none after a no; a
// copy with no store offers no play log switch; the top row is headed with the realm picked and its
// figures carry units; the orders open their own entries on the card and in the map's key; the
// seat's contradictions are a list; no story line is only "Overturned"; each era says why; the
// realm picked stays in sight when the card is scrolled; settings stand in two groups; nothing on
// the first screen is under 12px at 1280 by 720.
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo#world=6963&era=160';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const errs = [];
  // ---- a copy with no store (a file, itch.io)
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
  const whose = await p.$eval('#ticker .res.whose .v', x => x.textContent).catch(() => null);
  const picked = await p.$eval('#card .who b', x => x.textContent);
  check('the top row is headed with the realm picked (' + whose + ')', whose === picked, [whose, picked]);
  const units = await p.$$eval('#ticker .res .u', xs => xs.map(x => x.textContent));
  check('food and product say their units (' + units.join('; ') + ')', units.some(u => /months/.test(u)) && units.includes('a month'), units);
  const chips = await p.$$eval('#card .chip .tt', xs => [...new Set(xs.map(x => x.dataset.t))]);
  check('the orders on the card open their entries (' + chips.length + ')', chips.length >= 2 && chips.every(t => /^order-|^the directorate$/.test(t)), chips);
  const key = await p.$$eval('#key .tt', xs => xs.map(x => x.dataset.t));
  check('the map key opens all five orders', ['order-tributary', 'order-capitalist', 'order-communal', 'the directorate', 'order-collapsed'].every(k => key.includes(k)), key);
  await p.hover('#card .chip .tt'); await p.waitForSelector('.tip', { timeout: 3000 }).catch(() => {});
  const tip = await p.$eval('.tip', x => x.textContent).catch(() => '');
  check('an order chip opens a tooltip that says who takes the surplus', /goal number counts|goal number is/.test(tip), tip.slice(0, 120));
  await p.keyboard.press('Escape');
  const feeds = await p.$$eval('#card .feeds li', xs => xs.map(x => x.textContent));
  check('the contradictions are a list, each with its share of the limit (' + feeds.length + ')', feeds.length >= 2 && feeds.every(t => /\d+%\s*$/.test(t)) && /its limit/.test(await p.$eval('#card .order', x => x.textContent)), feeds);
  const why = await p.$$eval('#eras button', xs => xs.map(x => x.title.length));   // (item 1119: in each era's tip)
  check('each era says why it is milder or harder', why.length === 4 && why.every(n => n > 40), why);
  const pin = await p.evaluate(() => { const d = document.querySelector('#card > div'); d.scrollTop = 1e5; const r = document.querySelector('#card .who b').getBoundingClientRect(), c = d.getBoundingClientRect(); return [d.scrollTop > 100, r.top >= c.top && r.bottom <= c.bottom]; });
  check('the realm picked stays in sight when the card is scrolled', pin[0] && pin[1], pin);
  const grp = await p.$$eval('#card details.setup .grp h4', xs => xs.map(x => x.textContent));
  check('settings stand in two named groups (' + grp.join(', ') + ')', grp.length === 2, grp);
  const none = await p.$eval('#card details.setup', x => x.textContent);
  check('a copy with no store offers no play log switch', !/play log/i.test(none), none.slice(-160));
  // every realm's story: no badge that is only "Overturned", and the kinds are named
  const kinds = new Set(); let bare = 0;
  for (let k = 0; k < 34; k++) {
    for (const t of await p.$$eval('#card .story .tl li .badge:nth-child(2)', xs => xs.map(x => x.textContent))) { if (t === 'Overturned') bare++; kinds.add(t); }
    await p.click('#nextpol');
  }
  const turned = ["Burghers' revolution", 'Peasant rising', "Workers' revolution", 'Directorate formed', 'General rising', 'Liberal charter', 'Cadre takeover', 'Market restoration', "Warlord's tribute", 'Commune founded', 'Collapse'].filter(k => kinds.has(k));
  check('changes of order are named by kind (' + turned.join(', ') + ')', bare === 0 && turned.length >= 3 && !kinds.has('Change of order'), [bare, [...kinds]]);
  const small = await p.evaluate(() => { const out = [], card = document.querySelector('#card > div').getBoundingClientRect(); const w = document.createTreeWalker(document.querySelector('#frame'), NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!n.textContent.trim()) continue; const e = n.parentElement; if (!e.offsetParent || e.closest('.pane')) continue; const fs = parseFloat(getComputedStyle(e).fontSize); if (fs < 11.95) out.push(e.tagName + '.' + e.className + ' ' + fs.toFixed(1)); } return [...new Set(out)]; });
  check('nothing on the first screen is under 12px at 1280 by 720', small.length === 0, small);
  check('no page errors', errs.length === 0, errs);
  await p.close();
  // ---- a copy with a store: nothing is written until the card is answered
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => { window.__sent = []; window.claude = { use: async k => k === 'db' ? { doc: path => ({ set: async () => { window.__sent.push(path); } }) } : { id: async () => 'u1', can: async () => true } }; });
  const q = await ctx.newPage(); q.on('pageerror', e => errs.push(e.message));
  await q.goto(PAGE); await q.waitForSelector('#begin', { timeout: 60000 }); await q.waitForSelector('#plogon', { state: 'attached', timeout: 5000 });
  check('the play log box starts unticked', !(await q.$eval('#plogon', x => x.checked)), null);
  await q.click('#begin'); await q.waitForSelector('#plog-yes', { timeout: 5000 });
  check('the question comes before the first game runs, and nothing has been written', (await q.evaluate(() => window.__sent.length)) === 0, await q.evaluate(() => window.__sent));
  const both = await q.$$eval('.consent .row button', xs => xs.map(x => [x.getBoundingClientRect().width | 0, x.getAttribute('aria-pressed')]));
  check('its two buttons weigh the same', both.length === 2 && Math.abs(both[0][0] - both[1][0]) <= 2 && both[0][1] === both[1][1], both);
  await q.click('#plog-no'); await q.waitForTimeout(300);
  for (let i = 0; i < 3; i++) await q.keyboard.press('Space'), await q.waitForTimeout(400);
  check('after a no, nothing is written', (await q.evaluate(() => window.__sent.length)) === 0, await q.evaluate(() => window.__sent));
  const kept = await q.evaluate(() => JSON.parse(localStorage.getItem('strata-game')));
  check('the answer is kept on the device', kept.plogPick === true && kept.plog === false, kept);
  await q.reload(); await q.waitForSelector('#begin', { timeout: 60000 }); await q.click('#begin'); await q.waitForTimeout(500);
  check('it is asked once', !(await q.$('#plog-yes')), null);
  // a yes writes
  const r = await ctx.newPage(); await r.goto(PAGE); await r.evaluate(() => localStorage.removeItem('strata-game')); await r.reload(); await r.waitForSelector('#begin', { timeout: 60000 }); await r.waitForSelector('#plogon', { state: 'attached' });
  await r.click('#begin'); await r.waitForSelector('#plog-yes'); await r.click('#plog-yes'); await r.waitForTimeout(400);
  check('after a yes, the log is written', (await r.evaluate(() => window.__sent.length)) > 0, null);
  await r.close(); await ctx.close();
  check('no page errors with a store', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
