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
  await p.goto(PAGE); await p.waitForTimeout(600);
  await p.click('#begin'); await p.waitForTimeout(300);
  await p.click('#play'); await p.waitForTimeout(2500); await p.click('#play'); await p.waitForTimeout(300);
  await p.click('#savebtn'); await p.waitForTimeout(200);
  const code = await p.$eval('#savecode', t => t.value), d = dec(code);
  check('a code carries format 2, its generator and its map', d.f === 2 && d.g >= 1 && d.m > 0 && typeof d.k === 'string', d);
  const load = async c => {
    if (await p.$eval('#card', x => x.hidden)) { await p.click('#savebtn'); await p.waitForTimeout(150); }
    await p.fill('#savecode', c); await p.click('#saveload'); await p.waitForTimeout(800);
    const hidden = await p.$eval('#card', x => x.hidden);
    return hidden ? '' : await p.$eval('#savemsg', m => m.textContent);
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
  check('a generator this build lacks loads on a new map and says so', /generator 999/.test(m), m);
  m = await load(enc(Object.assign({}, d, { k: '00000000', e: 'old' })));
  check('other history on the same map says both', /on the map you played/.test(m) && /history came out differently/.test(m), m);
  m = await load('STRATA.bm90IGEgc2F2ZQ');
  check('rubbish is not a save', /not a Strata save code/.test(m), m);
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
