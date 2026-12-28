// Page test, items 812, 814, 817 and 818: the reign in view (page part 32-reign.js).
// Run after `cargo run --release --bin strata -- game`:  node tools/page/reign.js
// Checks: a game begun shows the agenda over the pins, with the reign's year and, once a year has
// turned, its next aim as a figure against its mark and the contradiction nearest its limit; a
// row opens the page behind it; a letter that repeats is counted and not sent (a movement's
// second strike in eight years, a place on the world market that is not the first, a league), and
// a first strike, a first place and a rising are sent; what was counted is one line of the year's
// card, once; a question answered before says so, with the year and the answer, and marks that
// answer among its options, and a question never asked says nothing; a bill withdrawn by the
// player sends no letter of loss; over a page that fills the map a waiting decision can be pressed;
// (815, 816) a reign's summary leads with six figures and what it did, the table folded under
// them, and the card that ends a reign says who rules now; (813, 819) the agenda's head names the
// act the reign is in, and a change of act is written into the story without stopping the clock;
// (820) the order of the seat put in question raises the last act, which holds the clock, shows
// three answers with their figures, and stepping aside seats the next order.
const path = require('path');
const { chromium } = require('playwright');
const FILE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html');
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(FILE + '?turbo#world=1015&era=80'); await p.waitForSelector('#begin', { timeout: 90000 });
  check('before a game there is no agenda in view', await p.evaluate(() => { const a = document.getElementById('agenda'); return !a || a.hidden || !a.getClientRects().length; }), null);
  await p.click('#begin'); await p.waitForTimeout(400);
  for (let i = 0; i < 3 && !(await p.$eval('#card', x => x.hidden)); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(150); }
  const R = () => p.evaluate(() => window.__strata.reign());
  const T = (f, ...a) => p.evaluate(([f, a]) => window.__strata.reignTest[f](...a), [f, a]);
  const month = n => p.evaluate(n => { for (let i = 0; i < n; i++) window.__strata.month(); }, n);
  let head = await p.$eval('#agenda .ph', x => x.textContent);
  check('a game begun shows the agenda, on the reign\'s first year', /year 1$/.test(head), head);
  const ACTS = ['Quiet years', 'Lean years', 'Villages stir', 'A new charter', 'Mending', 'Boom', 'Glut', 'Squeeze', 'Struggle', 'A new order', 'Reckoning', 'Steady years', 'Scarcity', 'Caste', 'Founding', 'Encirclement', 'The plan', 'Strain', 'Emergency', 'Crisis'];
  const r0 = await R();
  check('and its head names the act the reign is in', ACTS.includes(r0.act) && r0.head.startsWith(r0.act), r0);
  check('the agenda stands over the pins in the outliner', await p.evaluate(() => { const a = document.getElementById('agenda'), q = document.getElementById('pins'); return a.parentNode.id === 'outliner' && a.nextElementSibling === q; }), null);
  await month(14); await p.waitForTimeout(300);
  let ag = (await R()).agenda;
  check('after a year the next aim is a figure against its mark', ag.length >= 1 && ag.some(x => /[\d,]+ of [\d,]+$/.test(x)), ag);
  check('and the contradiction nearest its limit, with the realm\'s state', ag.some(x => /^[A-Z][^·]+? ▸? ?\d+%$/.test(x)), ag);
  head = await p.$eval('#agenda .ph', x => x.textContent);
  check('the reign\'s year has moved on', /year [23]$/.test(head), head);
  await p.click('#agenda button:not(.ph)'); await p.waitForTimeout(300);
  check('a row opens the realm page behind it', await p.evaluate(() => !!document.querySelector('.side') && document.querySelector('.side').getClientRects().length > 0 && !document.body.classList.contains('panelshut')), null);
  // letters
  await T('yearLine');   // (whatever the months played counted)
  await p.evaluate(() => { document.getElementById('toasts').innerHTML = ''; });   // (and sent: three letters at most stand at once, so theirs would leave no room for these)
  const cause = t => '<span class="bh">A cause · Tyot</span>' + t;
  check('a movement\'s first strike is sent', (await T('toast', cause('The Lamp Society of Tyot called a strike in Tyot.'), 'legend')) === 1, null);
  check('its second inside eight years is counted', (await T('toast', cause('The Lamp Society of Tyot called a strike in Tyot.'), 'legend')) === 0, null);
  check('another movement\'s strike is sent', (await T('quiet', cause('The Home Goods League of Tyot called a strike in Tyot.'), 'legend')) === false, null);
  check('a rising is sent', (await T('quiet', cause('The Lamp Society of Tyot rose in Tyot.'), 'legend')) === false, null);
  check('a movement fading is counted', (await T('quiet', cause('The Lamp Society of Tyot faded in Tyot.'), 'legend')) === true, null);
  check('a place that is not the first is counted', (await T('quiet', '<span class="bh">Standing · Cloth</span>Cloth: a name in the trade, 4th in the world, 9% of what is made.', 'ok')) === true, null);
  check('first place is sent', (await T('quiet', '<span class="bh">Standing · Cloth</span>1st in the world in cloth, 31% of what is made.', 'ok')) === false, null);
  check('first place again inside eight years is counted', (await T('quiet', '<span class="bh">Standing · Cloth</span>1st in the world in cloth, 33% of what is made.', 'ok')) === true, null);
  check('a league is counted', (await T('quiet', '<span class="bh">Legend · Tyot</span>The owners formed a league to see the Free trade made law.', 'legend')) === true, null);
  check('a crisis, a war and a warning are sent', !(await T('quiet', '<span class="bh">Crisis · Tyot</span>The banks shut.', 'legend')) && !(await T('quiet', '<span class="bh">War · Tyot</span>War.', 'legend')) && !(await T('quiet', '<b>Want is spreading.</b> 43%', '')), null);
  const line = await T('yearLine');
  check('what was counted is one line of the year\'s card', /class="rec also"/.test(line) && /Also: 2 turns among the movements, 1 league formed, 2 places changed on the world market\./.test(line.replace(/<[^>]+>/g, '')), line);
  check('and is said once', (await T('yearLine')) === '', null);
  // a question remembers
  const q = { title: 'A union drive at the works', region: 0, options: [['Recognise the union.', 0, [], true], ['Break the drive', 40, [], true]] };
  check('a question never asked says nothing', (await T('asked', q)) === '||', await T('asked', q));
  const y0 = await p.evaluate(() => window.__strata.frame().y);
  await T('beat', 'dil:' + q.title + '/0', q.title + '. You chose: Recognise the union.', { title: q.title, reg: 0, close: true });
  await month(13);
  const a = await T('asked', q);
  check('asked again, it gives the year and the answer', a.replace(/<[^>]+>/g, '').startsWith('Asked before in year ' + y0 + '. You chose: Recognise the union.'), a);
  check('and marks that answer among its options', a.endsWith('| · your answer in year ' + y0 + '|'), a);
  // a bill withdrawn is not a bill lost
  await p.evaluate(() => { const b = document.querySelector('[data-rail="realm:laws"]'); if (b) b.click(); }); await p.waitForTimeout(300);
  let law = null;
  for (const row of await p.$$('.lawrow:not(.on)')) { await row.click({ timeout: 1500 }).catch(() => {}); await p.waitForTimeout(150); law = await p.$('[data-law]:not([disabled])'); if (law) break; }
  if (law) {
    await law.click(); await p.waitForTimeout(300);
    const tabled = (await R()).bill;
    await p.evaluate(() => { const d = document.getElementById('dropbill'); if (d) d.click(); }); await p.waitForTimeout(400);
    const r = await R();
    check('a bill tabled is watched', tabled !== null && tabled !== undefined, tabled);
    check('a bill withdrawn sends no letter of loss', r.said === 0 && r.bill === null && !(await p.$eval('#toasts', x => x.textContent)).includes('A bill is lost'), r);
  } else console.log('skip a bill: no law can be tabled on this seat');
  // over a page that fills the map
  for (let i = 0; i < 3 && !(await p.$eval('#card', x => x.hidden)); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(150); }
  await p.evaluate(() => { const w = document.getElementById('panelwide'); if (w && w.getAttribute('aria-pressed') !== 'true') w.click(); }); await p.waitForTimeout(300);
  const full = await p.evaluate(() => document.body.classList.contains('panelfull'));
  if (full) {
    const hit = await p.evaluate(() => { const w = document.getElementById('waiting'); w.hidden = false; document.body.classList.add('outneeds'); const r = w.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); const pins = document.getElementById('agenda').getClientRects().length; w.hidden = true; return [e && e.id, pins]; });
    check('over a whole-map page a waiting decision can be pressed', hit[0] === 'waiting', hit);
    check('and the agenda gives way to the page', hit[1] === 0, hit);
  } else console.log('skip the whole-map page: it did not open');
  // (813, 819) an act that changes is written into the story, and is a sentence of the year's card
  await T('yearLine');
  await T('actWas', 'An act that was');
  await month(12);
  const r1 = await R();
  check('a change of act is written into the story', r1.turns.some(t => new RegExp('^' + r1.act + ' follows an act that was').test(t)), r1);
  check('nothing stopped the clock for it', await p.$eval('#card', x => x.hidden), null);
  // (815, 816) the verdict and the accession
  await month(12);
  const sum = await T('sum', 0);
  check('a reign\'s summary leads with six figures', (sum.match(/class="vtile[ "]/g) || []).length === 6 && sum.indexOf('vtiles') < sum.indexOf('<table'), sum.slice(0, 300));
  check('and folds the full account under them', /<details class="account"><summary>The full account<\/summary><table/.test(sum), null);
  check('what the reign did is told from the story, the answer given among it', /class="runup deeds"/.test(sum) && sum.replace(/<[^>]+>/g, '').includes('You chose: Recognise the union.'), sum.slice(0, 900));
  const acc = await T('accession');
  check('the card that ends a reign says who rules now, and the line', /(The lords|The councils) now rule<|(Capital|The Directorate) now rules</.test(acc) && /Your goal<[^!]*(Enlarge the estate|Accumulate capital|Enough for all|Raise output)!/.test(acc), acc.slice(0, 900));
  // (820) the last act
  for (let i = 0; i < 3 && !(await p.$eval('#card', x => x.hidden)); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(150); }
  const before = await p.evaluate(() => { const s = window.__strata.frame().seat; return { mode: s.mode, reigns: s.reigns.length, pending: !!s.pending }; });
  if (!before.pending) {
    check('the order put in question raises a last act', (await T('lastAct')) === 1, null);
    check('and offers no standing answer, since it is always asked', await p.evaluate(() => { const c = document.querySelector('.dil.last'); return !!c && !c.querySelector('[data-stand]'); }), null);
    const q = await p.evaluate(() => window.__strata.frame().seat.pending);
    check('it holds the clock, and is not a rising', q && q.last === true && q.major === true && q.rising === false, q);
    check('three answers: a throw with its odds, a handover with its treasury, a peaceful end', q.options.length === 3 && /^\d+ in 100 the order holds/.test(q.options[0][2][0]) && /the next order starts with \d+/.test(q.options[1][2][0]) && /in peace/.test(q.options[2][2][0]) && q.options[2][1] === 0, q.options);
    await p.evaluate(() => { document.body.classList.remove('outneeds'); window.strataPanel && strataPanel.close && strataPanel.close(); }); await p.waitForTimeout(300);
    await p.click('#waiting', { timeout: 5000 }).catch(e => console.log('     (waiting: ' + e.message.split('\n')[0] + ')')); await p.waitForTimeout(500);
    const head = await p.evaluate(() => { const h = [...document.querySelectorAll('.dil.last h3')].find(x => x.getClientRects().length); return h ? h.textContent : [document.getElementById('waiting').hidden, document.getElementById('card').hidden, document.querySelectorAll('.dil.last').length]; });
    check('its card is headed The last act', /^The last act in /.test(String(head)), head);
    const mode0 = await p.evaluate(() => window.__strata.frame().seat.mode);
    await p.evaluate(() => { const b = [...document.querySelectorAll('.dil.last [data-opt]')].filter(x => x.getClientRects().length)[2]; b.click(); }); await p.waitForTimeout(200);
    for (let i = 0; i < 3 && !(await p.$eval('#card', x => x.hidden)); i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(150); }
    // (item 1162) the first reign to end on a device is followed, once, by the card that says the game is free
    const title = () => p.evaluate(() => { const c = document.getElementById('card'), h = c.querySelector('h2'); return !c.hidden && h ? h.textContent : ''; });
    let m = 0; for (; m < 14 && (await title()) !== 'Your reign has ended'; m++) await month(1);
    const ended = await p.$eval('#card', x => x.innerHTML);
    check('no word of the supporter pack before the reign\'s own card is closed', (await title()) === 'Your reign has ended' && !/supporter pack/.test(ended) && await p.evaluate(() => !localStorage.getItem('strata-support-seen')), await title());
    await p.evaluate(() => { window.WENT = []; window.open = u => { WENT.push(u); return null; }; });
    await p.click('#goon'); await p.waitForTimeout(200);
    check('then one card says the game is free, with three choices', (await title()) === 'Strata is free and stays free' && (await p.$$eval('#card .row button', xs => xs.map(x => x.textContent).join())) === 'Play on,See the pack,Follow for updates', await title());
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
    await p.click('#goon');
    check('one press closes it and opens nothing', (await title()) === '' && (await p.evaluate(() => WENT.length)) === 0, await title());
    // the same end told again: the card is spent; on a fresh device its two links open their pages; with no storage it is never shown
    const again = async how => { await p.evaluate(how => { if (how === 'fresh') localStorage.removeItem('strata-support-seen'); window.__strata.reignTest.ended(); }, how); await p.click('#goon'); await p.waitForTimeout(100); return title(); };
    check('it does not come back', (await again('spent')) === '', await title());
    for (const how of ['Escape', 'cross']) {
      await p.evaluate(() => { localStorage.removeItem('strata-support-seen'); window.__strata.reignTest.ended(); }); await p.waitForTimeout(100);
      if (how === 'Escape') await p.keyboard.press('Escape'); else await p.click('#card .xclose');
      await p.waitForTimeout(100); const seen = await title(); await p.keyboard.press('Escape'); await p.waitForTimeout(100);
      check('it follows a reign\'s card closed by ' + how + ', and Escape closes it', seen === 'Strata is free and stays free' && (await title()) === '', seen);
    }
    for (const id of ['seepack', 'followus']) { await again('fresh'); await p.click('#' + id); }
    check('the pack and the studio\'s page open, and the card closes', (await title()) === '' && (await p.evaluate(() => WENT.join(' '))) === 'https://blacklotusreforged.itch.io/strata/purchase https://blacklotusreforged.itch.io/', await p.evaluate(() => WENT));
    await p.evaluate(() => { localStorage.removeItem('strata-support-seen'); window.SET = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error('refused'); }; });
    check('where nothing can be kept it is not shown', (await again('spent')) === '', await title());
    await p.evaluate(() => { Storage.prototype.setItem = SET; });
    await month(14 - m);
    const after = await p.evaluate(() => { const s = window.__strata.frame().seat; return { mode: s.mode, reigns: s.reigns.length, treasury: s.treasury }; });
    check('stepping aside ends the reign and seats the next order', after.mode !== mode0 && after.reigns === before.reigns + 1, after);
    // (811) the line of reigns: a band for each reign of the seat, the newest on top
    const bands = await p.evaluate(() => { const d = document.createElement('div'); d.innerHTML = window.__strata.reignTest.line(); return [...d.querySelectorAll('.band')].map(x => x.innerText.replace(/\s+/g, ' ')); });
    check('the line of reigns has a band for each reign, the newest first', bands.length === after.reigns && /to now/.test(bands[0]) && !/to now/.test(bands[bands.length - 1]), bands);
  } else console.log('skip the last act: another question was waiting');
  check('no script errors', errs.length === 0, errs);
  await b.close();
  process.exit(failed ? 1 : 0);
})();
