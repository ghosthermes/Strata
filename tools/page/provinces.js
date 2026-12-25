// Item 545, first slice: the Realm overview lists the realm's provinces, each with its order,
// its people and whether the centre's laws and levers run there (a province under another order
// is outside them: `Sim::ruled`).
// Item 930, slice 1: the box is "Who runs it" and stands for a realm of one region too; each row
// says who holds the region's offices and what they keep of its take, as the engine has it.
//   node tools/page/provinces.js [shot-prefix]
const { chromium } = require('playwright');
const path = require('path');
const BASE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench';
// (which seats hold a province under another order moves with the engine's rules, so they are
// looked for: on each world the frame names every realm whose provinces live under two orders,
// and its provinces are tried as seats until one shows the case)
const WORLDS = ['#world=7&era=240', '#world=77&era=240', '#world=7&era=160', '#world=77&era=160'];
let fails = 0;
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: process.argv[2] ? 2 : 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const read = () => p.evaluate(() => { const F = window.__strata.frame(), s = F.seat; const all = F.r.map((r, i) => r[1] === s.polity ? i : -1).filter(i => i >= 0); return { seat: s.region, all, runs: all.filter(i => F.r[i][14]), pop: all.map(i => Math.round(F.r[i][2])) }; });
  let want = null, mixed = false;
  const start = async at => {
    await p.goto('about:blank'); await p.goto(BASE + at); await p.waitForSelector('#begin', { timeout: 60000 });
    await p.click('#begin'); await p.waitForTimeout(800);
    await p.evaluate(() => { const t = document.querySelector('#tut-off, [data-tut-off]'); if (t) t.click(); });
    want = await read();
    return want.all.length > want.runs.length;
  };
  search: for (const at of WORLDS) {
    if (await start(at)) { mixed = true; break; }
    const tries = await p.evaluate(() => { const F = window.__strata.frame(), by = {}; F.r.forEach((r, i) => { (by[r[1]] = by[r[1]] || []).push(i); }); return Object.values(by).filter(x => x.length > 1 && new Set(x.map(i => F.r[i][0])).size > 1).flat().slice(0, 6); });
    for (const i of tries) if (await start(at + '&seat=' + i)) { mixed = true; break search; }
  }
  await p.evaluate(() => strataPanel.open('realm')); await p.waitForTimeout(400);
  const box = await p.evaluate(() => { const x = document.querySelector('#pane-realm .provs'); if (!x) return null; const prev = x.previousElementSibling, rows = [...x.querySelectorAll('.provrow')].map(r => ({ i: +r.dataset.prov, runs: +r.dataset.runs, text: r.innerText.replace(/\s+/g, ' '), name: r.querySelector('.ins') ? r.querySelector('.ins').innerText : '', fig: r.querySelector('b.fig') ? r.querySelector('b.fig').innerText : '' })); return { head: x.dataset.provs, rows, badges: [...x.querySelectorAll('.rbadges .rbadge')].map(e => e.innerText.replace(/\s+/g, ' ')), wide: [...x.querySelectorAll('.provrow')].every(r => { const f = r.querySelector('b.fig').getBoundingClientRect(), o = x.getBoundingClientRect(); return f.right <= o.right + 1 && r.scrollWidth <= r.clientWidth + 1; }), after: !!document.querySelector('#pane-realm .risk') && !!(x.compareDocumentPosition(document.querySelector('#pane-realm .risk')) & Node.DOCUMENT_POSITION_PRECEDING) }; });
  {
    ok(!!box, 'the Realm overview carries the provinces box');
    ok(box && box.after, 'it stands after the rupture risk');
    ok(box && box.head === want.runs.length + ',' + want.all.length, `it counts where the laws run (${box && box.head}; the frame says ${want.runs.length} of ${want.all.length})`);
    ok(box && box.rows.length === want.all.length && box.rows.every(r => want.all.includes(r.i)), `one row a province (${box && box.rows.length})`);
    ok(box && box.rows[0].i === want.seat && /seat/.test(box.rows[0].text), 'the seat stands first and is marked');
    ok(box && box.rows.every(r => (r.runs === 1) === want.runs.includes(r.i) && (r.runs ? /your laws run/ : /outside your laws/).test(r.text)), 'each row says whether the laws run there, as the engine has it');
    ok(box && box.rows.every(r => r.name.length > 0 && /\d/.test(r.fig)), 'names in the name ink, people as figures');
    ok(box && /laws and levers run in \d+ of \d+/.test(box.badges[0] || ''), `figures lead (${box && box.badges.join(' · ')})`);
    ok(box && box.wide, 'the rows fit the panel');
    if (mixed) ok(box && box.badges.length === 2 && /% of the people outside your laws/.test(box.badges[1]), `a realm with a province under another order says how many people stand outside (${box && box.badges[1]})`);
    else console.log('--   no seat on the list holds a province under another order on this engine: the orange rows were not read');
    // a row's name opens that province
    const far = box.rows.find(r => r.i !== want.seat);
    if (far) { await p.click(`#pane-realm .provrow[data-prov="${far.i}"] .linkish`); await p.waitForTimeout(500); const at = await p.evaluate(() => (window.strataPanel.at && window.strataPanel.at()) || ''); ok(/region/.test(String(at)), `a name opens its province (${at})`); }
    if (process.argv[2]) { await p.evaluate(() => strataPanel.open('realm')); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('#pane-realm .provs').scrollIntoView({ block: 'center' })); await p.waitForTimeout(200); await p.screenshot({ path: process.argv[2] + '-provinces.png' }); }
  }
  // (841) a rising in a province outside the seat's laws says so on its card; one inside does not
  if (mixed) {
    const marks = await p.evaluate(() => {
      const F = window.__strata.frame(), s = F.seat, all = F.r.map((r, i) => r[1] === s.polity ? i : -1).filter(i => i >= 0);
      const out = all.find(i => !F.r[i][14]), ins = all.find(i => F.r[i][14]);
      const card = i => window.STRATA_BENCH.dilHTML({ rising: true, region: i, title: 'A province rises against you', text: '', options: [['Let them go', 0, [], true]], answer: -1 }, false);
      return [/outside your laws/.test(card(out)), /outside your laws/.test(card(ins))];
    }).catch(e => [String(e)]);
    ok(marks[0] === true && marks[1] === false, `a rising's card marks a province outside your laws, and only that (${marks})`);
  }
  // (930) the offices and the share kept
  const tiers = async (at, one) => {
    await p.evaluate(() => strataPanel.open('realm')); await p.waitForTimeout(400);
    const t = await p.evaluate(() => {
      const S = window.__strata, F = S.frame(), x = document.querySelector('#pane-realm .provs'); if (!x) return null;
      return { seat: F.seat.region, head: x.querySelector('h3').innerText, badges: x.querySelectorAll('.rbadges .rbadge').length, all: window.STRATA_BENCH.tiers(),
        fit: x.scrollWidth <= x.clientWidth + 1,
        rows: [...x.querySelectorAll('.provrow')].map(r => { const q = r.querySelector('.tiers'); return { i: +r.dataset.prov, mode: F.r[+r.dataset.prov][0], n: q ? q.querySelectorAll('[data-stand]').length : 0, stands: q ? [...q.querySelectorAll('[data-stand]')].map(e => +e.dataset.stand) : [], says: q ? q.querySelector('b.fig').innerText : '', way: q ? q.querySelector('[data-way]').dataset.way : '' }; }) };
    });
    ok(!!t && /who runs it/i.test(t.head), `${at}: the box says who runs it`);
    if (!t) return;
    ok(one === (t.rows.length === 1), `${at}: ${t.rows.length} region${t.rows.length === 1 ? '' : 's'} listed`);
    if (one) ok(t.badges === 0, `${at}: one region needs no count of where the laws run`);
    ok(t.rows.every(r => { const e = t.all[r.i]; if (!e) return r.mode === 4 && r.n === 0; const o = [e[3], e[4]].filter(Boolean); return r.n === o.length && r.stands.every((s, k) => s === o[k][1]) && r.says === Math.round(100 * e[0]) + '%' && r.way === (e[1] - e[0] > 0.01 ? 'rising' : e[1] - e[0] < -0.01 ? 'falling' : 'steady'); }), `${at}: offices, share and its way as the engine has them`);
    ok(t.rows.every(r => r.n === 0 || r.n === (r.i === t.seat ? 1 : 2)), `${at}: a local body everywhere, a provincial government everywhere but the seat`);
    ok(t.fit, `${at}: the rows fit the panel`);
  };
  const size = () => p.evaluate(() => { const F = window.__strata.frame(), by = {}; F.r.forEach((r, i) => { if (r[0] !== 4) (by[r[1]] = by[r[1]] || []).push(i); }); const v = Object.values(by).sort((a, b) => b.length - a.length); return { big: v[0][0], small: (v.find(x => x.length === 1) || [-1])[0] }; });
  const z = await size();
  for (const [seat, name, one] of [[z.big, 'the largest realm', false], [z.small, 'a realm of one region', true]]) {
    if (seat < 0) { console.log('--   no ' + name + ' in this world'); continue; }
    await start('#world=7&era=240&seat=' + seat); await tiers(name, one);
    // hovering the share opens its causes; the region's own page carries the same line
    await p.hover('#pane-realm .provs [data-way]'); await p.waitForTimeout(900);
    const tip = await p.evaluate(() => [...document.querySelectorAll('.tip')].map(e => e.innerText).join(' '));
    ok(/by law/.test(tip) && /organisation/.test(tip) && /a month from the treasury/.test(tip), `${name}: the share's tooltip gives the law's share, what moves it and what it costs`);
    if (process.argv[2]) { await p.evaluate(() => document.querySelector('#pane-realm .provs').scrollIntoView({ block: 'center' })); await p.hover('#pane-realm .provs [data-way]'); await p.waitForTimeout(900); await p.screenshot({ path: process.argv[2] + (one ? '-one.png' : '-large.png') }); }
    await p.mouse.move(5, 5);
    await p.click('#pane-realm .provrow .linkish'); await p.waitForTimeout(500);
    ok(await p.evaluate(() => !!document.querySelector('#pane-region .tiers [data-way]')), `${name}: the region page carries the line`);
    if (process.argv[2]) await p.screenshot({ path: process.argv[2] + (one ? '-one-region.png' : '-large-region.png') });
  }
  ok(errs.length === 0, 'no page errors ' + errs.slice(0, 2).join(' | '));
  await b.close();
  console.log(fails ? fails + ' failed' : 'provinces: all pass'); process.exit(fails ? 1 : 0);
})();
