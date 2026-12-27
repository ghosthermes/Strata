// Page test, items 1110 to 1116: the experience and accessibility sprint. Run after
// `cargo run --release --bin strata -- game`:
//   node tools/page/comfort.js
// Checks: no line of small print under a menu's or a setting's name; the View card opens on the
// comfort settings; the colour-blind safe inks stand apart to all four kinds of sight and reach the
// map; reduced motion on the system gives Calm until the player chooses; "pause on crises" is
// kept; every window has a name for a screen reader; no word on a page is under 11 px in the frame
// itch.io gives; a step of the congress is 24 px each way; an untaken programme is marked.
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo#world=6963&era=80';
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
const lin = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const SIGHT = { all: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]], protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]], tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]] };
const lab = c => { const l = Math.cbrt(0.4122 * c[0] + 0.5363 * c[1] + 0.0514 * c[2]), m = Math.cbrt(0.2119 * c[0] + 0.6807 * c[1] + 0.1074 * c[2]), s = Math.cbrt(0.0883 * c[0] + 0.2817 * c[1] + 0.63 * c[2]); return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]; };
const see = (h, M) => { const c = [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16))); return lab(M.map(r => Math.max(0, Math.min(1, r[0] * c[0] + r[1] * c[1] + r[2] * c[2])))); };
(async () => {
  const b = await chromium.launch();
  try {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: 'reduce' }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 });
    const eras = await p.evaluate(() => { const f = document.querySelector('.beginrow').getBoundingClientRect().top; return [...document.querySelectorAll('#eras button')].map(x => x.getBoundingClientRect().bottom <= f); });
    check('all four starts are in view above Begin (1119)', eras.length === 4 && eras.every(Boolean), eras);
    const calm = () => p.evaluate(() => document.body.classList.contains('calm'));
    check('a system set to reduce motion gets Calm', await calm(), 0);
    check('the start card has a name', !!(await p.getAttribute('#card', 'aria-label')), 0);
    await p.click('#begin'); await p.waitForTimeout(400);
    check('an untaken programme is marked in the agenda', await p.$$eval('#agenda button.due', x => x.length) === 1, 0);
    const small = {};
    for (const s of ['overview', 'build', 'market', 'budget', 'causes', 'classes', 'laws', 'hegemony', 'war', 'region']) {
      await p.evaluate(s => s === 'region' ? strataPanel.open(s) : strataPanel.open('realm', s), s); await p.waitForTimeout(150);
      for (const [k, v] of await p.evaluate(() => [...document.querySelectorAll('#frame *')].filter(e => e.offsetWidth && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => [e.tagName + '.' + e.className + ' ' + e.textContent.trim().slice(0, 20), parseFloat(getComputedStyle(e).fontSize)]).filter(x => x[1] < 11))) small[s + ' ' + k] = v;
      if (s === 'hegemony') { const low = await p.$$eval('.lineset.amend button', bs => bs.map(x => x.getBoundingClientRect()).filter(r => r.width && (r.width < 24 || r.height < 24)).length); check('a step of the congress is at least 24 px each way', low === 0, low); }
    }
    check('no word under 11 px at 1280 by 720', Object.keys(small).length === 0, small);
    await p.evaluate(() => strataPanel.close());
    const open = async id => { await p.evaluate(id => { document.getElementById('menubtn').click(); if (id) document.getElementById(id).click(); }, id); await p.waitForTimeout(150); };
    for (const id of ['', 'm-view', 'm-theme', 'm-sound', 'm-save']) {
      await open(id);
      const c = await p.evaluate(() => { const c = document.getElementById('card'); return { name: c.getAttribute('aria-label'), h: c.querySelector('h2').textContent.trim(), notes: [...c.querySelectorAll('.decs button small, .muted.small')].filter(x => x.offsetWidth).map(x => x.textContent), prose: [...c.querySelectorAll('div.muted:not([id])')].filter(x => x.offsetWidth && x.textContent.length > 60).map(x => x.textContent), unnamed: [...c.querySelectorAll('input, select, textarea')].filter(x => !x.labels.length && !x.getAttribute('aria-label')).map(x => x.id) }; });
      check((id || 'the menu') + ': named, no small print, every box named', c.name === c.h && !c.notes.length && !c.prose.length && !c.unnamed.length, c);
    }
    // (1140 to 1142) what a new reign asks first, the law in force first, and no tip over a card
    check('the Realm page offers the programme until one is taken', await p.evaluate(() => { document.getElementById('card').hidden = true; strataPanel.open('realm', 'overview'); const b = document.querySelector('#pane-realm .firstact'); if (!b || b.getBoundingClientRect().bottom > 400) return false; b.click(); const c = document.getElementById('card'), ok = !c.hidden; c.hidden = true; return ok; }), 0);
    const late = await p.evaluate(() => { strataPanel.open('realm', 'laws'); return [...document.querySelectorAll('.lawq')].filter(q => q.querySelector('.lawrow.on') && !q.querySelector('.lawrow').classList.contains('on')).length; });
    check('a law in force heads its question', late === 0, late);
    await p.evaluate(() => strataPanel.close()); await p.mouse.move(640, 500); await p.hover('#menubtn'); await p.waitForTimeout(500); const up = await p.$$eval('.tip', x => x.length); await p.click('#menubtn'); await p.waitForTimeout(500);
    check('the menu opens with no tip over it', up > 0 && await p.$$eval('.tip', x => x.filter(t => t.offsetParent || t.getClientRects().length).length) === 0, up);
    await p.evaluate(() => { document.getElementById('card').hidden = true; });
    const heads = await p.evaluate(() => { document.getElementById('card').hidden = true; strataPanel.open('realm', 'build'); const h = [...document.querySelectorAll('#pane-realm h3')].filter(x => x.offsetParent).map(x => x.textContent.replace('?', '')); strataPanel.close(); return h; });
    const own = heads.findIndex(x => /former owners|owners' building/.test(x)), yard = heads.findIndex(x => /^Buildings/.test(x));
    check('the Build page shows its buildings before the owners\' pool (1118)', yard >= 0 && yard < own, heads);
    // (1143, 1144) buildings above the fold, and no dots where a first year has no figures yet
    const first = await p.evaluate(() => { strataPanel.open('realm', 'build'); const y = document.querySelector('#pane-realm .ytile').getBoundingClientRect(); strataPanel.open('realm', 'budget'); const b = document.querySelector('#pane-realm .book').innerText; strataPanel.close(); return { y: Math.round(y.bottom), b }; });
    check('the first buildings stand whole above the fold', first.y < 620, first.y);
    check('the Books hold no rows of dots', !/^\s*·\s*$/m.test(first.b), first.b);
    await open('');
    await p.click('#m-pause'); await open('m-view');
    check('the View card opens on Comfort', await p.$eval('#card h3', x => x.textContent) === 'Comfort' && await p.$$eval('#vw-comfort .row', x => x.length) >= 6, 0);
    await p.click('[data-vw="calm"][data-v="0"]'); await p.waitForTimeout(150); check('and the player can still choose motion', !(await calm()), 0);
    const inks = () => p.evaluate(() => ['yellow', 'blue', 'red', 'purple', 'gray'].map(k => getComputedStyle(document.documentElement).getPropertyValue('--' + k).trim()));
    const was = await inks(); await p.click('[data-vw="cb"][data-v="1"]'); await p.waitForTimeout(200); const now = await inks(), near = [];
    check('Colour-blind safe lays its own order inks', now.every((x, i) => x !== was[i]), [was, now]);
    for (const k in SIGHT) for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) { const x = see(now[i], SIGHT[k]), y = see(now[j], SIGHT[k]), d = 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); if (d < 15) near.push([k, now[i], now[j], +d.toFixed(1)]); }
    check('every two of them stand apart to all four kinds of sight', near.length === 0, near);
    await p.click('[data-dys="1"]'); await p.evaluate(() => __strata.autosave());
    await p.reload(); await p.waitForFunction(() => document.getElementById('loading').hidden && !document.getElementById('card').hidden, null, { timeout: 60000 });
    check('the choices are kept', !(await calm()) && JSON.stringify(await inks()) === JSON.stringify(now) && await p.evaluate(() => document.body.classList.contains('dysfont') && JSON.parse(localStorage.getItem('strata-game')).pause === false), await inks());
    await p.evaluate(() => { const c = document.getElementById('titleset'); if (c) { c.click(); document.getElementById('set-view').click(); } }); await p.waitForTimeout(150);
    if (await p.$('[data-vw="cb"]')) { await p.click('[data-vw="cb"][data-v="0"]'); await p.waitForTimeout(150); check('and off gives the pack its inks back, before any world is made', JSON.stringify(await inks()) === JSON.stringify(was), await inks()); }
    check('no page errors', errs.length === 0, errs);
  } finally { await b.close(); }
  console.log(failed ? 'comfort: FAILED ' + failed : 'comfort: all pass'); process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
