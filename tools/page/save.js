// Page test, item 285: save codes carry a format and a generator, and older codes are lifted.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/save.js
// Checks: a fresh code loads back to the same history; a format-1 code (before 0.93, with no
// format, generator or map print) loads to the same history too; a code from a newer format is
// refused with a reason; a generator this build lacks, or other history, loads and says so.
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo';
const enc = o => 'STRATA.' + Buffer.from(JSON.stringify(o), 'utf8').toString('base64url');
const dec = c => JSON.parse(Buffer.from(c.replace(/^STRATA\./, ''), 'base64url').toString('utf8'));
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 }); await p.waitForTimeout(600);
  await p.click('#begin'); await p.waitForTimeout(300);
  await p.click('#play'); await p.waitForTimeout(2500); await p.click('#play'); await p.waitForTimeout(300);
  await p.click('#savebtn'); await p.waitForTimeout(200);
  const code = await p.$eval('#savecode', t => t.value), d = dec(code);
  check('a code carries format 2, its generator and its map', d.f === 2 && d.g >= 1 && d.m > 0 && typeof d.k === 'string', d);
  const load = async c => {
    if (await p.$eval('#card', x => x.hidden)) { await p.click('#savebtn'); await p.waitForTimeout(150); }
    await p.fill('#savecode', c); await p.click('#saveload'); await p.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 120000 }); await p.waitForTimeout(150);
    await p.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 120000 }); await p.waitForTimeout(300);
    const hidden = await p.$eval('#card', x => x.hidden);
    if (hidden) return '';
    // (item 721) a replay that is another game stops on a card that says so
    if (await p.$('#card .drift')) { const t = await p.$eval('#card .drift', x => x.textContent); await p.click('#drift-on'); return 'CHANGED ' + t; }
    return await p.$eval('#savemsg', m => m.textContent);
  };
  let m = await load(code);
  check('a fresh code loads to the same history', m === '', m);
  // a format-1 code was made on generator 1 (since 0.97 new games are on generator 2), so the
  // old code is made from a game on generator 1: the same choices replayed there, saved again
  await load(enc(Object.assign({}, d, { g: 1, k: undefined, m: undefined })));
  if (await p.$eval('#card', x => x.hidden)) { await p.click('#savebtn'); await p.waitForTimeout(150); }
  const d1 = dec(await p.$eval('#savecode', t => t.value));
  check('a game on generator 1 saves as generator 1', d1.g === 1, d1.g);
  const old = Object.assign({}, d1); delete old.f; delete old.g; delete old.m;
  m = await load(enc(old));
  check('a format-1 code is lifted and loads to the same history', m === '', m);
  m = await load(enc(Object.assign({}, d, { f: d.f + 7, v: '9.9.9' })));
  check('a newer format is refused with a reason', /newer build/.test(m) && /9\.9\.9/.test(m), m);
  m = await load(enc(Object.assign({}, d, { g: 999 })));
  check('a generator this build lacks loads on a new map and says so', /^CHANGED/.test(m) && /generator 999/.test(m), m);
  m = await load(enc(Object.assign({}, d, { k: '00000000', e: 'old' })));
  check('other history on the same map stops on the card that says so', /^CHANGED/.test(m) && /rules differ/.test(m) && /led somewhere else/.test(m), m);
  m = await load('STRATA.bm90IGEgc2F2ZQ');
  check('rubbish is not a save', /not a Strata save code/.test(m), m);
  // save slots (item 113): games kept by name on the device, newest first; saved over, loaded,
  // and deleted only on a second press; a full list says so
  const slots = () => p.$$eval('.slot', xs => xs.map(x => x.querySelector('b').textContent));
  if (await p.$eval('#card', x => x.hidden)) { await p.click('#savebtn'); await p.waitForTimeout(150); }
  await p.fill('#slotname', 'First'); await p.click('#slotnew'); await p.waitForTimeout(150); await p.click('#goon');
  await p.click('#play'); await p.waitForTimeout(1200); await p.click('#play'); await p.waitForTimeout(200);
  const st1 = await p.evaluate(() => __strata.state());
  await p.click('#savebtn'); await p.waitForTimeout(150);
  await p.fill('#slotname', 'Second'); await p.click('#slotnew'); await p.waitForTimeout(150);
  let names = await slots();
  check('games are kept by name, newest first', names.join() === 'Second,First', names);
  const badges = await p.$$eval('.slot:first-child .badge', xs => xs.map(x => x.textContent));
  check('each kept game shows its realm and date as badges', badges.length >= 2 && /^Y \d+ · \d{2} [A-Z][a-z]{2}$/.test(badges[1]), badges);
  await p.click('.slot[data-slot="1"] [data-slotgo="load"]'); await p.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 120000 }); await p.waitForTimeout(800);
  const st0 = await p.evaluate(() => __strata.state());
  check('loading a kept game brings it back', st0 !== st1 && await p.$eval('#card', x => x.hidden), st0 === st1);
  await p.click('#savebtn'); await p.waitForTimeout(150);
  await p.click('.slot[data-slot="0"] [data-slotgo="load"]'); await p.waitForFunction(() => document.getElementById('loading').hidden, null, { timeout: 120000 }); await p.waitForTimeout(800);
  check('and the other kept game is the later one', await p.evaluate(() => __strata.state()) === st1, '');
  await p.click('#savebtn'); await p.waitForTimeout(150);
  await p.click('.slot[data-slot="1"] [data-slotgo="over"]'); await p.waitForTimeout(150);
  names = await slots();
  check('saving over a kept game moves it to the top', names.join() === 'First,Second', names);
  await p.click('.slot[data-slot="0"] [data-slotgo="del"]'); await p.waitForTimeout(100);
  check('a first press on delete only asks', (await slots()).length === 2 && /for good/.test(await p.$eval('.slot[data-slot="0"] [data-slotgo="del"]', x => x.textContent)), await slots());
  await p.click('.slot[data-slot="0"] [data-slotgo="del"]'); await p.waitForTimeout(150);
  names = await slots();
  check('a second press deletes it', names.join() === 'Second', names);
  await p.evaluate(() => { const one = JSON.parse(localStorage.getItem('strata-slots'))[0]; localStorage.setItem('strata-slots', JSON.stringify(Array.from({ length: 12 }, () => one))); });
  await p.click('#goon'); await p.click('#savebtn'); await p.waitForTimeout(150);
  await p.click('#slotnew'); await p.waitForTimeout(150);
  check('a full list says so and keeps what it had', /places are taken/.test(await p.$eval('#slotmsg', x => x.textContent)) && (await slots()).length === 12, await p.$eval('#slotmsg', x => x.textContent));
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
