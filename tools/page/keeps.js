// Page test, items 990 to 993: a game is not lost to a closed tab, a second tab, a browser that
// will not store it, or a damaged save.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/keeps.js [part ...]
//   order    an order given since the month closed is there when the page is opened again
//   tabs     two tabs: the last one a game was opened in keeps it, the other says so and can take it back
//   room     storage full or blocked: a notice that stays, and words that are true of each
//   damaged  a save that cannot be read is passed over, said so, and never shown as "Y undefined"
//   odd      a typed world number its own link can open, and a link cut short
//   stranger a code from someone else cannot run a script of its own, and an honest one keeps its story whole
//   quiet    "don't warn me again for 25 years" is kept with the save (item 1125)
//   drift    the card for a save that came back changed is left by its own buttons only
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench&noahead';
let failed = 0;
const check = (n, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  got ' + JSON.stringify(got))); if (!ok) failed++; };
const dec = c => JSON.parse(Buffer.from(c.replace(/^STRATA\./, ''), 'base64url').toString('utf8'));
const enc = d => 'STRATA.' + Buffer.from(JSON.stringify(d), 'utf8').toString('base64url');

const page = async ctx => { const p = await ctx.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); return p; };
const settled = p => p.waitForFunction(() => document.getElementById('loading').hidden && window.__strata, null, { timeout: 120000 }).then(() => p.waitForTimeout(150));
const open = async p => { await p.goto('about:blank'); await p.goto(PAGE); await settled(p); };
const begin = async (p, world = 6963) => { await p.goto('about:blank'); await p.goto(PAGE + '#world=' + world + '&era=80'); await p.waitForSelector('#begin', { timeout: 120000 }); await settled(p); await p.click('#begin'); await p.waitForTimeout(150); };
const goOn = async p => { await p.click('#continue'); await settled(p); };
const months = (p, n) => p.evaluate(n => { for (let i = 0; i < n; i++) { document.getElementById('card').hidden = true; __strata.month(); } }, n);
const store = (p, k) => p.evaluate(k => localStorage.getItem(k), k);
const text = (p, s) => p.evaluate(s => [...document.querySelectorAll(s)].map(x => x.innerText).join(' / '), s);
const state = p => p.evaluate(() => __strata.state());
// set the first lever that can be moved, on whichever page of the rail holds it
const lever = async p => {
  for (const r of await p.$$eval('#rail [data-rail]', x => x.map(b => b.dataset.rail))) {
    if (await p.evaluate(r => { if (!strataPanel.isOpen() || strataPanel.at() !== r) { const t = document.querySelector('#rail [data-rail="' + r + '"]'); if (t) t.click(); }
      const b = [...document.querySelectorAll('.steps button')].find(b => !b.disabled && b.getClientRects().length && b.getAttribute('aria-pressed') !== 'true'); if (b) b.click(); return !!b; }, r)) return true;
  }
  return false;
};

const PARTS = {
  async order(ctx) {
    const p = await page(ctx); await begin(p); await months(p, 2);
    const n = dec(await store(p, 'strata-save')).log.length;
    const label = await p.evaluate(() => { const m = JSON.parse(localStorage.getItem('strata-save-meta')), f = __strata.frame(); return [[m.y, m.mo, m.d, m.name.replace(/.* /, '')].join(), [f.y + 1, f.mo, (f.d || 0) + 1, f.y + 1].join()]; });
    check('the date Continue will name is the kept game\'s own, not the month before', label[0] === label[1], label);
    await p.evaluate(() => { document.getElementById('card').hidden = true; });
    check('an order can be given', await lever(p), 0);
    const was = await state(p); await open(p);
    check('the order went into the kept game as the page closed', dec(await store(p, 'strata-save')).log.length > n, dec(await store(p, 'strata-save')).log);
    await goOn(p); check('and stands when the game is opened again', (await state(p)) === was, 0);
    // a new game in its first month never takes the kept game's place by being closed
    const kept = await store(p, 'strata-save'); await begin(p, 1007); await p.evaluate(() => { document.getElementById('card').hidden = true; }); await lever(p); await open(p);
    check('a new game closed in its first month leaves the kept game alone', (await store(p, 'strata-save')) === kept, 0);
    return [p];
  },
  async tabs(ctx) {
    const a = await page(ctx); await begin(a); await months(a, 2);
    const b = await page(ctx); await open(b); await goOn(b); await a.waitForTimeout(300);
    check('the first tab says its game is not being kept', /not being kept/.test(await text(a, '.toast')), await text(a, '.toast'));
    await months(b, 3); const bs = await store(b, 'strata-save'); await months(a, 1);
    check('and does not write over the other tab\'s game', (await store(a, 'strata-save')) === bs, 0);
    await a.waitForTimeout(10500); check('the notice stays past the life of any other', /not being kept/.test(await text(a, '.toast')), 0);
    await a.evaluate(() => [...document.querySelectorAll('.toast')].find(t => /not being kept/.test(t.innerText)).click()); await b.waitForTimeout(300);
    check('a press on it makes that tab\'s game the kept one', dec(await store(a, 'strata-save')).log.length > 0 && (await store(a, 'strata-save')) !== bs, 0);
    check('and the other tab says so in its turn', /not being kept/.test(await text(b, '.toast')), await text(b, '.toast'));
    await b.evaluate(() => { document.getElementById('card').hidden = true; document.getElementById('menubtn').click(); }); await b.click('#m-main'); await b.waitForTimeout(150);
    const s = JSON.parse(await store(b, 'strata-slots') || '[]'); check('leaving by the menu keeps the other game by name', s.length === 1, s.length);
    // a list drawn before another tab changed it: the row pressed is the save that goes
    await a.evaluate(() => { const s = JSON.parse(localStorage.getItem('strata-slots')); localStorage.setItem('strata-slots', JSON.stringify([Object.assign({}, s[0], { name: 'One', at: 1 }), Object.assign({}, s[0], { name: 'Two', at: 2 }), Object.assign({}, s[0], { name: 'Three', at: 3 })])); });
    await b.click('#loadgame'); await a.evaluate(() => { const s = JSON.parse(localStorage.getItem('strata-slots')); s.shift(); localStorage.setItem('strata-slots', JSON.stringify(s)); });
    for (let i = 0; i < 2; i++) await b.click('.slot[data-slot="1"] [data-slotgo="del"]');
    const left = JSON.parse(await store(b, 'strata-slots')).map(x => x.name).join();
    check('a delete takes the save on its own row, whatever moved', left === 'Three', left);
    return [a, b];
  },
  async room(ctx, br) {
    const p = await page(ctx); await begin(p); await months(p, 1); const m = await store(p, 'strata-save');
    await p.evaluate(() => { let n = 1 << 20, k = 0; while (n) { try { localStorage.setItem('fill' + k++, 'x'.repeat(n)); } catch (e) { n >>= 1; } } });
    await p.evaluate(() => { document.getElementById('card').hidden = true; }); await lever(p); await months(p, 6);
    check('full: the notice stays while others come and go', /no room left/.test(await text(p, '.toast')), await text(p, '.toast'));
    check('full: the last copy that fitted is still whole', dec(await store(p, 'strata-save')).log.length >= dec(m).log.length, 0);
    await p.evaluate(() => [...document.querySelectorAll('.toast')].find(t => /no room left/.test(t.innerText)).click());
    check('full: a press on it opens the save code', (await p.$eval('#savecode', x => x.value)).startsWith('STRATA.'), 0);
    await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (/^fill/.test(k)) localStorage.removeItem(k); }); await months(p, 1);
    check('with room again the notice goes and the game is kept', !/no room left/.test(await text(p, '.toast')) && dec(await store(p, 'strata-save')).log.length > dec(m).log.length, await text(p, '.toast'));
    const c2 = await br.newContext({ viewport: { width: 1600, height: 900 } }); await c2.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }));
    const q = await page(c2); await begin(q); await months(q, 4);
    check('blocked: the notice says the browser stores nothing', /does not let the game store/.test(await text(q, '.toast')), await text(q, '.toast'));
    await q.evaluate(() => { document.getElementById('card').hidden = true; document.getElementById('menubtn').click(); });
    check('blocked: the menu does not say the game is kept', /not being kept/.test(await text(q, '#card')), 0);
    await q.evaluate(() => [...document.querySelectorAll('.toast')].find(t => /does not let/.test(t.innerText)).click()); await q.click('#slotnew');
    check('blocked: and so does saving by name', /does not let the game store/.test(await q.$eval('#slotmsg', x => x.textContent)), 0);
    return [p, q];
  },
  async damaged(ctx) {
    const p = await page(ctx); await begin(p); await months(p, 1); const good = await store(p, 'strata-save'), meta = JSON.parse(await store(p, 'strata-save-meta'));
    const put = kv => p.evaluate(kv => { localStorage.clear(); for (const k in kv) localStorage.setItem(k, kv[k]); }, kv);
    const cut = good.slice(0, good.length >> 1), slot = Object.assign({}, meta, { name: 'Sound', code: good, at: 5 });
    await open(p); await put({ 'strata-save': cut, 'strata-save-meta': JSON.stringify(meta), 'strata-slots': JSON.stringify([slot, { code: 'zz' }]) }); await open(p);
    check('a damaged autosave is passed over for a sound save, and the menu says so', /saved as Sound/.test(await text(p, '#continue')) && /damaged/.test(await text(p, '#titlemsg')), await text(p, '#card'));
    await p.click('#loadgame'); const list = await text(p, '#card');
    check('a save with no year or name is listed without a hole in it', /damaged/i.test(list) && !/undefined|null|NaN/.test(list), list);
    await p.click('#goon'); await goOn(p); check('Continue opens the sound one', await p.evaluate(() => __strata.frame().y) >= 80, 0);
    await open(p); await put({ 'strata-save': 'zz', 'strata-save-meta': 'null' }); await open(p);
    const only = await text(p, '#card'); check('one damaged save alone is offered without a hole in its line', /Continue/.test(only) && !/undefined|null|NaN/.test(only), only);
    await goOn(p); check('and a press says what is wrong', /not a Strata save code/.test(await text(p, '#titlemsg')), await text(p, '#titlemsg'));
    return [p];
  },
  async odd(ctx) {
    const p = await page(ctx); await p.goto(PAGE + '#world=5&era=0&balance=%E0%A4%A'); await p.waitForSelector('#begin', { timeout: 120000 }).catch(() => {});
    check('a link cut short still starts the game', !!(await p.$('#begin')), 0);
    for (const [v, want] of [['3.7', '3'], ['99999999999999', '1000000000']]) {
      await p.evaluate(v => { document.getElementById('seed').value = v; document.getElementById('reseed').click(); }, v); await p.waitForTimeout(200); await p.waitForSelector('#begin', { timeout: 120000, state: 'attached' });
      const got = await p.evaluate(() => [document.getElementById('seed').value, /world=(\d+)&/.exec(location.hash)]); check('world ' + v + ' becomes ' + want + ', in the box and in the link', got[0] === want && got[1] && got[1][1] === want, got);
    }
    return [p];
  },
  async stranger(ctx) {
    const p = await page(ctx); await begin(p); await months(p, 40); const d = dec(await p.evaluate(() => __strata.save()));
    await open(p); await p.evaluate(c => __strata.load(c), enc(d)); const again = dec(await p.evaluate(() => __strata.save()));
    check('an honest code keeps its open stories, its mood and its log', Object.keys(d.st.th).length > 0 && JSON.stringify([d.st, d.log]) === JSON.stringify([again.st, again.log]), [d.st, again.st]);
    const bad = '<img src=x class=pwn onerror="window.PWN=1">';
    for (const t of Object.values(d.st.th)) { t.title = bad; t.open = true; t.y = d.era + 4; t.beats = [[d.era + 3, 1, bad, 1], [bad, bad, bad, 1]]; if (t.face) t.face = t.face.map(x => typeof x === 'string' ? bad : x); }
    d.st.ml = [[bad, bad, bad, bad], [d.era + 3, 1, bad, 1]];
    await open(p); await p.evaluate(c => __strata.load(c), enc(d)); await p.evaluate(() => { document.getElementById('card').hidden = true; });
    let words = 0, ran = 0; const look = async () => { const [w, r] = await p.evaluate(() => [(document.body.textContent.match(/<img src=x/g) || []).length, document.querySelectorAll('img.pwn').length + (window.PWN || 0)]); words += w; ran += r; };
    for (const r of await p.$$eval('#rail [data-rail]', x => x.map(b => b.dataset.rail))) { await p.evaluate(r => strataPanel.open(...r.split(':')), r); await p.waitForTimeout(60); await look(); }
    await p.evaluate(() => strataPanel.open('realm', 'overview')); const n = await p.$$eval('[data-ev]', x => x.length);
    for (let i = 0; i < Math.min(n, 12); i++) { await p.evaluate(i => { const x = document.querySelectorAll('[data-ev]')[i]; if (x) x.click(); }, i); await p.waitForTimeout(60); await look(); await p.evaluate(() => { document.getElementById('card').hidden = true; }); }
    check('a script hidden in a code is shown as words and never run', words > 0 && ran === 0, { words, ran });
    return [p];
  },
  async quiet(ctx) {
    const p = await page(ctx); await begin(p); await months(p, 14); const d = dec(await p.evaluate(() => __strata.save())), y = await p.evaluate(() => __strata.frame().y);
    d.st.mu = { n: { rising: y + 25, 13: y + 10, bad: y + 9, 14: 'x' }, a: { hunger: y + 50, unrest: '<b>', nosuch: y + 9 } };
    await open(p); await p.evaluate(c => __strata.load(c), enc(d)); const mu = dec(await p.evaluate(() => __strata.save())).st.mu;
    check('a promise not to warn again comes back with the save, and nothing else does', JSON.stringify(mu) === JSON.stringify({ n: { 13: y + 10, rising: y + 25 }, a: { hunger: y + 50 } }), mu);
    delete d.st.mu; await open(p); await p.evaluate(c => __strata.load(c), enc(d)); const old = dec(await p.evaluate(() => __strata.save())).st.mu;
    check('a save from before it was kept opens with none', JSON.stringify(old) === '{"n":{},"a":{}}', old);
    return [p];
  },
  async drift(ctx) {
    const p = await page(ctx); await begin(p); await months(p, 1); const x = dec(await store(p, 'strata-save')); x.k = 'deadbeef'; const code = enc(x);
    await open(p); await p.evaluate(c => localStorage.setItem('strata-save', c), code); await open(p); await goOn(p);
    check('a save that came back changed stops on its card', !!(await p.$('.drift')), 0);
    await p.keyboard.press('Escape'); await p.waitForTimeout(100);
    check('Escape does not choose for the player', !!(await p.$('#card:not([hidden]) .drift')) && !(await p.$('.drift .xclose, .drift ~ .xclose')), 0);
    await open(p); check('closing the page there leaves the kept game as it was', (await store(p, 'strata-save')) === code, 0);
    return [p];
  },
};
(async () => {
  const br = await chromium.launch(), want = process.argv.slice(2);
  for (const k of Object.keys(PARTS)) {
    if (want.length && !want.includes(k)) continue;
    const ctx = await br.newContext({ viewport: { width: 1600, height: 900 } });
    try { const ps = await PARTS[k](ctx, br); const errs = ps.flatMap(p => p.errs); check(k + ': no page errors', errs.length === 0, errs); } catch (e) { check(k + ' ran to its end', false, String(e).slice(0, 300)); }
    await ctx.close();
  }
  await br.close(); process.exit(failed ? 1 : 0);
})();
