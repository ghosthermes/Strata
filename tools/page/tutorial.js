// Page test, item 547: the tutorial. A box shows once, the first time a part of the screen is
// used, beside that part and with a line round it; it never stops the clock; every box can turn
// them all off, the choice outlives a reload as saves do, and the menu turns them back on from
// the first box. A browser driven by a script gets no boxes unless it asks (this test asks).
//   node tools/page/tutorial.js [dir for stills]
const path = require('path');
const { chromium } = require('playwright');
// (world 11: the seat offered first has no alert at the start, whose own box would come before the others)
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '#world=11&era=80';
const SHOTS = process.argv[2];
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const shot = async n => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, n + '.png') }); };
  const box = () => p.evaluate(() => {
    const t = document.querySelector('#tutor'), r = document.querySelector('#tutring'), f = document.querySelector('#frame').getBoundingClientRect();
    if (t.hidden) return null;
    const a = t.getBoundingClientRect(), q = r.getBoundingClientRect();
    return { step: t.dataset.step, title: t.querySelector('.th').textContent, words: t.innerText.length, inside: a.left >= f.left && a.top >= f.top && a.right <= f.right && a.bottom <= f.bottom, ring: [q.left, q.top, q.width, q.height].map(Math.round), at: [a.left, a.top].map(Math.round) };
  });
  const rectOf = s => p.evaluate(s => { const q = document.querySelector(s).getBoundingClientRect(); return [q.left - 3, q.top - 3, q.width + 6, q.height + 6].map(Math.round); }, s);
  // what the box covers of the parts a player reads beside it, and where its part lies
  const covers = () => p.evaluate(() => {
    const q = document.querySelector('#tutor').getBoundingClientRect(), r = document.querySelector('#tutring').getBoundingClientRect(), pins = document.querySelector('#pins').getBoundingClientRect();
    const over = ['#timebox', '#panelhead', '#rail', '#strata', '.core', ...[...document.querySelectorAll('#pins > section')].map((x, k) => '#pins > section:nth-child(' + (k + 1) + ')')].filter(s => { const x = document.querySelector(s); if (!x || !x.getClientRects().length) return false; const z = x.getBoundingClientRect(); return q.left < z.right && q.right > z.left && q.top < z.bottom && q.bottom > z.top; });
    return { over, at: r.top >= pins.top - 6 && r.bottom <= pins.bottom + 6 && r.left >= pins.left - 6 ? 'pins' : '' };
  });
  const state = () => p.evaluate(() => window.__strata.tutor.state());
  const begin = async () => { await p.goto('about:blank'); await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 }); await p.waitForTimeout(300); await p.click('#begin'); await p.waitForTimeout(300); };
  const next = async step => { await p.waitForFunction(s => { const t = document.querySelector('#tutor'); return !t.hidden && t.dataset.step === s; }, step, { timeout: 5000 }).catch(() => {}); return box(); };

  await begin();
  check('a scripted browser gets no box unasked', (await box()) === null, await box());
  await p.evaluate(() => window.__strata.tutor.on());
  let t = await next('clock');
  check('a new game opens on the clock\'s box', t && t.step === 'clock' && t.title === 'The clock', t);
  check('the line is drawn round the clock', t && JSON.stringify(t.ring) === JSON.stringify(await rectOf('[data-tut="clock"]')), t && t.ring);
  check('the box stands inside the frame and is short', t && t.inside && t.words < 330, t);
  check('the box covers neither the date nor the list under the clock', (await covers()).over.length === 0, await covers());
  check('the box did not take the keyboard', await p.evaluate(() => !document.querySelector('#tutor').contains(document.activeElement)));
  await shot('1-clock');
  // (item 1021) a card opened over the box's part takes the box off at once, and gives it back after
  await p.click('#menubtn'); await p.waitForTimeout(100);
  check('a card over the box\'s part takes the box off at once', (await box()) === null, await box());
  await p.click('#m-resume'); t = await next('clock');
  check('and a box not yet read comes back when the card shuts', t && t.step === 'clock', [t, await state()]);
  // Space runs the clock with the box open; the clock's box goes, and the figures' box comes
  await p.keyboard.press('Space');
  t = await next('ticker');
  check('running the clock closes its box and brings the figures\' box', t && t.step === 'ticker', t);
  check('a box does not stop the clock', (await p.evaluate(() => document.querySelector('#clock').dataset.run)) === '1');
  await shot('2-ticker');
  await p.keyboard.press('Space');
  const at0 = t.at; await p.waitForTimeout(700);
  check('an open box holds still', JSON.stringify((await box()).at) === JSON.stringify(at0));
  await p.click('#tut-ok'); await p.waitForTimeout(1600);
  // a lever pressed for the first time
  await p.evaluate(() => { const b = document.querySelector('#pane-realm [data-sub="budget"], #pane-realm .subtabs [data-sub]'); b.click(); });
  t = await next('pages');
  check('the first page opened brings the pages\' box', t && t.step === 'pages', t);
  check('the pages\' box points at the rail and stays off the page\'s head', t && (await covers()).over.length === 0 && JSON.stringify(t.ring) === JSON.stringify(await rectOf('#rail')), [t, await covers()]);
  await shot('3-pages');
  await p.click('#tut-ok'); await p.waitForTimeout(1600);
  const lever = await p.evaluate(() => {
    for (const s of document.querySelectorAll('.subtabs [data-sub]')) { s.click(); const b = document.querySelector('#pane-realm [data-lever] .steps button:not([disabled]):not([aria-pressed="true"])'); if (b && b.getClientRects().length) { b.click(); return b.closest('[data-lever]').dataset.lever; } }
    return null;
  });
  t = await next('lever');
  check('the first lever pressed brings the lever\'s box', t && t.step === 'lever', [lever, t, await state()]);
  await shot('4-lever');
  await p.click('#tut-ok'); await p.waitForTimeout(1600);
  // the first order: the box points at the list under the clock, where the order now stands
  await p.evaluate(() => { window.strataPanel.open('realm', 'build'); }); await p.waitForTimeout(300);
  await p.evaluate(() => { const o = [...document.querySelectorAll('#pane-realm [data-order]:not([disabled])')].find(x => x.getClientRects().length); if (o) o.click(); });
  t = await next('build');
  check('the first order brings the building box, round the list of sites', t && t.step === 'build' && (await covers()).at === 'pins', [t, await covers()]);
  check('and it covers no other row of the list, nor the clock', (await covers()).over.length === 0, await covers());
  // Esc shuts the box and leaves the page it speaks of
  await p.evaluate(() => document.querySelectorAll('.tip').forEach(x => x.remove()));
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  check('Esc shuts the box and not the page', (await box()) === null && await p.evaluate(() => window.strataPanel.isOpen()), await box());
  await p.waitForTimeout(1400);
  // the legends, from the rail (their box never came: the rail's press was taken for a page's)
  await p.click('#rail [data-rail="legends"]');
  t = await next('legends');
  check('the legends opened from the rail bring their box', t && t.step === 'legends', [t, await state()]);
  // (item 972) "Your realm" in the legends holds your realm's lines, not every ruler's roads and laws
  const lines = () => p.evaluate(() => [...document.querySelectorAll('#events li.k-dec')].map(x => x.innerText));
  const own = await lines();
  await p.click('#lf [data-f="all"]'); const all = await lines(); await p.click('#lf [data-f="realm"]');
  const at = x => ((x.match(/ was finished in ([^.]+)\./) || [])[1]) || '';
  await p.evaluate(() => window.strataPanel.open('realm', 'overview')); await p.waitForTimeout(300);
  const mine = await p.evaluate(() => document.querySelector('#pane-realm').textContent); await p.evaluate(() => window.strataPanel.open('legends')); await p.waitForTimeout(200);
  check('works finished in other realms stand under Everywhere and not under Your realm', all.some(x => at(x) && !mine.includes(at(x))) && own.every(x => !at(x) || mine.includes(at(x))), [own.slice(0, 4), all.length]);
  await p.click('#tut-ok'); await p.waitForTimeout(1600);
  // a region chosen on the map
  const mapAt = async (fx, fy) => { const m = await p.evaluate(() => { const q = document.querySelector('#map').getBoundingClientRect(); return [q.left, q.top, q.width, q.height]; }); await p.mouse.click(m[0] + m[2] * fx, m[1] + m[3] * fy); };
  // (a page of politics lies over the whole map since item 557: shut it to reach the map)
  await p.evaluate(() => { if (document.body.classList.contains('panelfull')) window.strataPanel.close(); }); await p.waitForTimeout(300);
  // (a world's history moves with the engine's rules, and the middle of the map may be sea: press
  // spots until one is land and its region's page is up)
  const land = async skip => { for (const [fx, fy] of [[0.5, 0.5], [0.3, 0.3], [0.7, 0.4], [0.6, 0.7], [0.3, 0.6], [0.8, 0.5]].slice(skip)) { await mapAt(fx, fy); await p.waitForTimeout(250); if (await p.evaluate(() => !document.querySelector('#pane-region').closest('[hidden]') && document.querySelector('#pane-region').getClientRects().length > 0)) return true; } return false; };
  check('a press on land opens its region', await land(0));
  t = await next('region');
  check('a region chosen on the map brings the region\'s box', t && t.step === 'region', [t, await state()]);
  await shot('5-region');
  // seen once, never again: the same uses bring nothing
  await p.click('#tut-ok'); await p.waitForTimeout(1600);
  await land(3); await p.waitForTimeout(400);
  check('a box is shown once', (await box()) === null, await box());
  // the map views, then every box off for good
  await p.click('#modebtn');
  t = await next('mapmode');
  check('the map views\' box', t && t.step === 'mapmode', t);
  await shot('6-mapmode');
  await p.click('#tut-off'); await p.waitForTimeout(300);
  let st = await state();
  check('Turn tutorials off closes the box and is kept', st.off === true && (await box()) === null && /"off":true/.test(await p.evaluate(() => localStorage.getItem('strata-tutor'))), st);
  await p.keyboard.press('Escape');
  await p.click('#strata [data-stratum]'); await p.waitForTimeout(400);
  check('off: a first use brings nothing', (await box()) === null);
  // a reload, a new game: still off
  await begin(); await p.evaluate(() => window.__strata.tutor.on()); await p.waitForTimeout(600);
  st = await state();
  check('off outlives a reload and a new game', st.off === true && (await box()) === null, st);
  // the menu turns them back on, from the first box
  await p.click('#menubtn'); await p.waitForTimeout(200);
  check('the menu has the switch, unticked', (await p.evaluate(() => { const c = document.querySelector('#tut-on'); return c && c.checked; })) === false);
  await shot('7-menu');
  await p.click('#tut-on'); await p.click('#m-resume');
  t = await next('clock');
  st = await state();
  check('turned back on, the boxes begin again', st.off === false && t && t.step === 'clock', [st, t]);
  // the start card's Settings has it too
  await p.goto('about:blank'); await p.goto(PAGE); await p.waitForSelector('#begin', { timeout: 60000 }); await p.waitForTimeout(300);
  check('the start card\'s Settings has the switch', await p.evaluate(() => { const c = document.querySelector('.setup #tut-on'); return !!c && c.checked; }));
  // a decision's card
  await p.click('#begin'); await p.waitForTimeout(300);
  await p.evaluate(() => { window.__strata.tutor.on(); document.querySelector('#speed [data-s="5"]').click(); document.querySelector('#play').click(); });
  let dec = null, year = null;
  for (let k = 0; k < 400 && !(dec && year); k++) {
    const s = await p.evaluate(() => { const t = document.querySelector('#tutor'), c = document.querySelector('#card'); return { step: t.hidden ? '' : t.dataset.step, card: !c.hidden, run: document.querySelector('#clock').dataset.run }; });
    if (s.step === 'decision' && !dec) { dec = await box(); await shot('8-decision'); }
    if (s.step === 'yearcard' && !year) { year = await box(); await shot('9-yearcard'); }
    if (s.step) await p.click('#tut-ok').catch(() => {});
    else if (s.card) await p.evaluate(() => { const c = document.querySelector('#card'); const o = c.querySelector('#later') || c.querySelector('button'); if (o) o.click(); c.hidden = true; });
    else if (s.run !== '1') await p.click('#play').catch(() => {});
    await p.waitForTimeout(150);
  }
  check('the year\'s card brings its box', !!year && year.inside, year);
  check('the first card that stops the clock brings its box, over the card', !!dec && dec.inside, [dec, await state()]);
  // (item 1020) with no clear place against its part the box goes to the nearest clear one: every
  // trouble and list a long reign can show under the clock, on a small screen
  const q = await b.newPage({ viewport: { width: 1280, height: 720 } }); q.on('pageerror', e => errs.push(e.message));
  await q.goto(PAGE.replace('era=80', 'era=240')); await q.waitForSelector('#begin', { timeout: 60000 }); await q.waitForTimeout(300); await q.click('#begin');
  await q.evaluate(() => { document.querySelector('#speed [data-s="5"]').click(); document.querySelector('#play').click(); });
  let al = null;
  for (let k = 0; k < 200 && !al; k++) {
    al = await q.evaluate(() => { const c = document.querySelector('#card'); if (!c.hidden) { (c.querySelector('#later') || c.querySelector('button')).click(); c.hidden = true; } if (document.querySelector('#clock').dataset.run !== '1') document.querySelector('#play').click(); return document.querySelectorAll('#alerts [data-alert]').length > 1 && document.querySelectorAll('#pins > section').length > 0; });
    if (!al) await q.waitForTimeout(150);
  }
  await q.evaluate(() => { if (document.querySelector('#clock').dataset.run === '1') document.querySelector('#play').click(); document.querySelector('#card').hidden = true; localStorage.setItem('strata-tutor', '{}'); window.__strata.tutor.on(); });
  let over = null;
  for (let k = 0; k < 12 && !over; k++) {
    over = await q.evaluate(() => { const t = document.querySelector('#tutor'); if (t.hidden) return null; if (t.dataset.step !== 'alerts') { document.querySelector('#tut-ok').click(); return null; }
      const a = t.getBoundingClientRect(); return [...document.querySelectorAll('#timebox, #alerts [data-alert], #pins > section, #lvup')].filter(x => { const z = x.getBoundingClientRect(); return z.width && a.left < z.right && a.right > z.left && a.top < z.bottom && a.bottom > z.top; }).map(x => x.id || x.innerText.slice(0, 30)); });
    if (!over) await q.waitForTimeout(700);
  }
  check('the box on what needs you covers no trouble and no list under the clock', !!al && !!over && over.length === 0, [al, over]);
  // (item 1093) laws, the Market, classes and war each have a box, once, while their page is up
  const w = await b.newPage({ viewport: { width: 1280, height: 720 } }); w.on('pageerror', e => errs.push(e.message));
  await w.goto(PAGE); await w.waitForSelector('#begin', { timeout: 60000 }); await w.waitForTimeout(300); await w.click('#begin');
  await w.evaluate(() => { localStorage.setItem('strata-tutor', '{}'); window.__strata.tutor.on(); });
  const onPage = async (want, open) => {
    await open(); let r = null;
    for (let k = 0; k < 14; k++) {
      r = await w.evaluate(() => { const t = document.querySelector('#tutor'); if (t.hidden) return null; const a = t.getBoundingClientRect(), hits = s => [...document.querySelectorAll(s)].some(x => { const z = x.getBoundingClientRect(); return z.width && a.left < z.right && a.right > z.left && a.top < z.bottom && a.bottom > z.top; }); return { step: t.dataset.step, words: t.innerText.length, over: ['#timebox', '#rail', '.core', '#panelhead', '#paneltabs', '#pins > section'].filter(hits) }; });
      if (r && r.step === want) break;
      if (r) await w.click('#tut-ok');
      await w.waitForTimeout(400);
    }
    check('the first look at ' + want + ' brings its box, short and clear of the clock and the page\'s head', r && r.step === want && r.words < 340 && r.over.length === 0, r);
    if (process.argv[2]) await w.screenshot({ path: process.argv[2] + '/first-' + want + '.png' });
    await w.click('#tut-ok').catch(() => {}); await w.waitForTimeout(1400);
  };
  const tab = s => async () => { if (!(await w.$('#paneltabs [data-rail="realm:' + s + '"]'))) { await w.click('#rail [data-rail="politics"]'); await w.waitForTimeout(300); } await w.click('#paneltabs [data-rail="realm:' + s + '"]'); };
  await onPage('market', () => w.click('#rail [data-rail="realm:market"]'));
  await onPage('war', () => w.keyboard.press('F7'));
  await onPage('budget', () => w.click('#rail [data-rail="realm:budget"]'));
  // (item 1160) Movements waits until your realm has one to answer. Asked before the laws: they share a page
  const moved = await w.evaluate(() => { for (let k = 0; k < 240; k++) { window.__strata.month(); document.querySelector('#card').hidden = true; if (window.__strata.frame().seat.causes.length) return true; } return false; });
  if (moved) await onPage('causes', tab('causes'));
  await onPage('laws', tab('laws')); await onPage('classes', tab('classes'));
  await w.click('#paneltabs [data-rail="realm:laws"]'); await w.waitForTimeout(600);
  check('and not a second time', await w.evaluate(() => document.querySelector('#tutor').hidden || document.querySelector('#tutor').dataset.step !== 'laws'));
  // (item 1022) the Books' forecast takes off what a hoard loses when the year closes, by the engine's own rule
  const bk = await q.evaluate(() => { const F = window.__strata.frame(); window.strataPanel.open('realm', 'budget'); const d = document.querySelector('#pane-realm .book').innerText; return { t: F.seat.treasury, lost: -F.book[0][9], text: d }; });
  const n = (bk.text.match(/a year from now, about\s+([\d,]+)/i) || [])[1], take = (bk.text.match(/if next year is like the last\s+\+?([\d,]+)/i) || [])[1];
  check('a rich realm\'s forecast counts the claim on its hoard', !take || bk.t + +take.replace(/,/g, '') < 310 || (/claimed from the hoard\s+−[\d,]+\s+a year from now/i.test(bk.text) && +n.replace(/,/g, '') < bk.t + +take.replace(/,/g, '')), [bk.t, bk.lost, n, take]);
  console.log('     treasury', Math.round(bk.t), 'take', take, 'forecast', n, 'claimed last year', Math.round(bk.lost));
  check('no page errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
