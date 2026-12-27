// Page test, item 1099: the codex, the whole game explained, opened from the menus.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/codex.js [picture folder]
// Checks: the start card, the title menu and the in-game menu all open it, and Back goes where the
// player came from; every entry shows with a title, a lead line, its exact rules
// folded under it with every figure filled in, and somewhere to go on to; the page
// names given as "On the screen" are real buttons; the laws come out of the engine; the search finds
// an entry and a word; a glossary word is a link once an entry; nothing runs out of the window; and
// no entry tells a new ruler that the first years are eased (a standing rule).
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?turbo';
const OUT = process.argv[2];
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: OUT ? 2 : 1 })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const shot = n => OUT ? p.screenshot({ path: path.join(OUT, n + '.png') }) : null;
  await p.goto(PAGE); await p.waitForSelector('#codexbtn', { timeout: 60000 });
  await p.click('#codexbtn');
  check('the start card opens it on the first entry', await p.$eval('.cxpage h2', x => x.textContent) === 'How it all fits together');
  await shot('codex-start');
  const keys = await p.$$eval('.cxlist [data-cx]', xs => xs.map(x => x.dataset.cx).filter(k => !k.startsWith('word:')));
  const plates = [], bad = [], text = [], named = new Set();
  const go = async k => { const q = '.cxlist [data-cx="' + k + '"]'; await p.$eval(q, x => { x.closest('details').open = true; }); await p.click(q); };
  for (const k of keys) {
    await go(k);
    // the plate: a picture and a sentence for the entry and for each corner, all four different, and few words in sight
    const four = [];
    for (let i = -1; i < 3; i++) {
      if (i >= 0) await p.click('[data-corner="' + i + '"]');
      four.push(await p.evaluate(() => { const x = document.querySelector('.cxplate'), f = x.querySelector('figure img'), l = x.querySelector('.lead'), m = x.querySelector('.cxmore > summary').getBoundingClientRect(), pg = document.querySelector('.cxpage').getBoundingClientRect(); return [f ? f.src : '', l.textContent, l.getBoundingClientRect().height / parseFloat(getComputedStyle(l).lineHeight), m.bottom <= pg.bottom]; }));
      if (OUT) await shot('codex-' + k + (i < 0 ? '' : '-' + (i + 1)));
    }
    await p.click('[data-corner="2"]');
    if (new Set(four.map(x => x[0])).size < 4 || four.some(x => !x[0] || !x[1] || x[1].split(' ').length > 24 || x[2] > 2.1 || !x[3])) plates.push([k, four.map(x => [x[0].length, ...x.slice(1)])]);
    const s = await p.evaluate(() => {
      const pg = document.querySelector('.cxpage'), tts = [...pg.querySelectorAll('.tt')].map(x => x.dataset.t);
      return { h: pg.querySelector('h2').textContent, lead: !!pg.querySelector('.lead'), see: pg.querySelectorAll('.cxsee button').length, wide: pg.scrollWidth - pg.clientWidth, twice: tts.length - new Set(tts).size, rules: pg.querySelectorAll('.cxrules:not([data-table]) div').length, shut: !pg.querySelector('.cxmore').open, raw: /[{}]|undefined|NaN/.test(pg.textContent), at: ([...pg.querySelectorAll('p.muted')].map(x => x.textContent).find(t => t.startsWith('On the screen: ')) || '').slice(15), all: pg.textContent };
    });
    text.push(s.all); s.at.split(', ').filter(Boolean).forEach(x => named.add(x));
    await p.$$eval('.cxpage details', xs => xs.forEach(x => x.open = true));
    const wide = await p.$eval('.cxpage', x => x.scrollWidth - x.clientWidth);
    if (!s.lead || !s.see || s.wide > 0 || wide > 0 || s.twice || !s.rules || !s.shut || s.raw) bad.push([k, s, wide].map(x => x.all ? { ...x, all: 0 } : x));
  }
  check('all ' + keys.length + ' entries show whole, each with its exact rules folded and leading on', keys.length > 30 && !bad.length, bad);
  check('every entry has four woodcuts and a sentence for each, in two lines at most, nothing cut off', !plates.length, plates);
  const eased = text.filter(t => /first (ten|10|six|few) years|grace|protected/i.test(t)).length;
  check('no entry says a new ruler is eased in', !eased, eased);
  const PAGES = ['Realm', 'Build', 'Books', 'Market', 'Politics', 'Movements', 'Classes', 'Laws', 'Hegemony', 'War', 'Region', 'Legends'];
  check('the pages it names exist', named.size > 8 && [...named].every(x => PAGES.includes(x)), [...named]);
  await go('capital'); await p.click('.cxmore > summary'); await p.click('.cxrules[data-table=laws] summary');
  const laws = await p.$$eval('.cxrules[data-table=laws] div b', xs => xs.map(x => x.textContent));
  check('capital lists its laws out of the engine', laws.length > 15 && laws.includes('Ten-hour day'), laws.length);
  await shot('codex-laws');
  await p.click('.cxsee [data-cx=councils]');
  check('"Leads to" opens the next entry and marks it in the contents', await p.$eval('.cxlist [aria-current=true]', x => x.dataset.cx) === 'councils');
  await p.fill('#cxfind', 'profit');
  const hits = await p.$$eval('.cxlist [data-cx]', xs => xs.map(x => x.dataset.cx));
  check('the search finds entries and words', hits.includes('capital') && hits.includes('word:rate of profit'), hits);
  await p.click('.cxlist [data-cx="word:rate of profit"]');
  check('a word shows its glossary entry', await p.$eval('.cxpage h2', x => x.textContent) === 'Rate of profit');
  await shot('codex-search');
  await p.fill('#cxfind', 'zzzz');
  check('a search with nothing says so', /Nothing here/.test(await p.$eval('.cxlist', x => x.textContent)));
  await p.click('#goon');
  check('Back returns to the start card', !!(await p.$('#begin')));
  await p.click('#begin'); await p.waitForTimeout(300);
  await p.click('#menubtn'); await p.click('#m-codex');
  check('the in-game menu opens it', !!(await p.$('.codex')));
  await p.click('#goon'); await p.waitForTimeout(100);
  check('Back returns to the game', await p.$eval('#card', x => x.hidden));
  await p.click('#menubtn'); await p.click('#m-main'); await p.waitForSelector('#titlecodex');
  await shot('codex-title');
  await p.click('#titlecodex');
  check('the title menu opens it with no world made', !!(await p.$('.codex')));
  await p.click('#goon');
  check('and Back returns to the title menu', !!(await p.$('#titlecodex')));
  check('no errors on the page', !errs.length, errs);
  await b.close(); process.exit(failed ? 1 : 0);
})();
