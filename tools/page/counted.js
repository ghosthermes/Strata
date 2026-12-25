// Page test: counted figures and woodcuts (items 459, 460). Thesis: people are counted as rows of
// figures, one unit a page, the last figure lit to its fraction, every row ending in its exact
// number; event cards open on a woodcut cut from the event's figures. Counter: a picture that
// does not follow the figures, or a replay that cuts a different block, is decoration. Synthesis:
// check a row's figures against its number, the Classes page against the engine's classes, and
// that the same event cuts the same block while other figures cut another.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/counted.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench#world=1015&era=80';
let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  // a row: 4,500 people at 1,000 a figure is four whole figures and half of one
  const R = await p.evaluate(() => { const d = document.createElement('div'); d.innerHTML = STRATA_BENCH.cfRow(4500, 1000, { head: 'cap' }); const s = d.firstChild; return { uses: s.querySelectorAll('use:not(.cfdim)').length, dim: s.querySelectorAll('use.cfdim').length, cut: s.querySelectorAll('svg svg:has(use:not(.cfdim))').length, w: +s.getAttribute('viewBox').split(' ')[2] }; });
  ok(R.uses === 5 && R.cut === 1 && R.dim === 1 && R.w === 43, `4,500 at 1,000 a figure: ${R.uses} figures, ${R.cut} lit to its fraction over a whole dim one (item 1094)`);
  const H = await p.evaluate(() => { const d = document.createElement('div'); d.innerHTML = STRATA_BENCH.cfRow(3000, 1000, { hungry: 1000 }); return [...d.querySelectorAll('use')].map(u => u.getAttribute('style')); });
  ok(H.length === 3 && /hunger/.test(H[2]) && !/hunger/.test(H[0]), 'the hungry are drawn last, in hunger\'s colour');
  // woodcuts: the same event cuts the same block; other figures cut another
  const W = await p.evaluate(() => { const f = (d, k) => STRATA_BENCH.woodcut('strike', d, k).match(/src="([^"]+)"/)[1]; const d = { out: 2000, head: 100, level: 3, lit: 0.5, risen: false }; return { same: f(d, 'x') === f(Object.assign({}, d), 'x'), crowd: f(d, 'x') !== f(Object.assign({}, d, { out: 800 }), 'x'), none: STRATA_BENCH.woodcut('nothing', d, 'x') === '' }; });
  ok(W.same, 'the same event cuts the same block');
  ok(W.crowd, 'a smaller strike cuts a smaller crowd');
  ok(W.none, 'a scene with nothing behind it is not cut');
  // Wuliuan's questions (items 660 to 663): each scene follows its figures, and cuts in every pack
  const Q = await p.evaluate(() => {
    const f = (n, d) => STRATA_BENCH.woodcut(n, d, 'q').match(/src="([^"]+)"/)[1], diff = (n, a, b) => f(n, a) !== f(n, b) && f(n, a) === f(n, Object.assign({}, a));
    return {
      run: diff('run', { owed: 0.4, people: 20000, head: 1000, level: 3 }, { owed: 0.9, people: 20000, head: 1000, level: 3 }),
      trust: diff('trust', { conc: 0.4, hungry: 5000, head: 500 }, { conc: 0.7, hungry: 5000, head: 500 }),
      apart: diff('apart', { t: [0.8, 1.3, 2.0] }, { t: [0.8, 1.3, 4.0] }),
      granary: diff('granary', { hungry: 5000, head: 250, months: 4 }, { hungry: 5000, head: 250, months: 9 }),
      front: diff('front', { dead: 900, head: 100 }, { dead: 1900, head: 100 }),
      arrivals: diff('arrivals', { came: 900, head: 100 }, { came: 1900, head: 100 }),
      glut: diff('glut', { full: 6 }, { full: 15 }),
      gate: diff('gate', { worn: 6 }, { worn: 14 }),
      press: diff('press', { done: 6 }, { done: 14 }),
      copy: diff('copy', { done: 6 }, { done: 14 }),
      mill: diff('mill', { lord: 3 }, { lord: 7 }),
      board: diff('board', { bars: [0.5, 0.7, 1] }, { bars: [0.5, 1, 0.7] }),
      barricade: diff('barricade', { risen: 900, head: 100 }, { risen: 2200, head: 100 }),
      desk: diff('desk', { open: 6 }, { open: 14 }),
      market: diff('market', { fill: [1, 1, 1, 1, 1, 1, 1, 1] }, { fill: [1, 0.4, 1, 1, 1, 1, 1, 1] }),
      clubs: diff('clubs', { lit: 6 }, { lit: 14 }),
      flats: diff('flats', { high: 8, low: 3 }, { high: 5, low: 4 }),
      scales: diff('scales', { sacks: 8 }, { sacks: 15 }),
      preacher: diff('preacher', { up: 6 }, { up: 14 }),
      vault: diff('vault', { full: 3 }, { full: 9 }),
      chest: diff('chest', { coins: 4 }, { coins: 31 }),
      commons: diff('commons', { down: 2, heads: 12 }, { down: 9, heads: 12 }),
      shop: diff('shop', { manned: 18, clock: 1 }, { manned: 11, clock: 1 }),
      decree: diff('decree', { heads: 8 }, { heads: 26 }),
      quay: diff('quay', { own: 4 }, { own: 15 }),
      border: diff('border', { lit: 11 }, { lit: 17 }),
      doors: diff('doors', { shut: 5 }, { shut: 13 }),
      sold: diff('sold', { t: [0.8, 1.3, 2.0] }, { t: [0.4, 1.3, 2.0] }),
    };
  });
  for (const k in Q) ok(Q[k], `the "${k}" scene follows its figures, and cuts the same block twice`);
  // (item 1096) the bank's columns: one for each tenth, all alike and evenly spaced, at every count
  const V = await p.evaluate(async () => { const out = []; for (let n = 2; n <= 12; n++) { const im = new Image(); im.src = STRATA_BENCH.woodcut('run', { owed: n / 10, people: 5000, head: 300, level: 3 }, 'v' + n).match(/src="([^"]+)"/)[1]; await im.decode(); const c = document.createElement('canvas'); c.width = 420; c.height = 1; const x = c.getContext('2d'); x.drawImage(im, 0, -60); const d = x.getImageData(0, 0, 420, 1).data, dark = d.slice(4 * 20, 4 * 20 + 3).join(); let row = ''; for (let i = 0; i < 420; i++) row += d.slice(4 * i, 4 * i + 3).join() === dark ? '0' : '1'; const at = []; for (let i = row.indexOf('0001110110100'); i >= 0 && at.length < n; i = row.indexOf('0001110110100', i + 1)) at.push(i); out.push([n, at.length, new Set(at.slice(1).map((v, i) => v - at[i])).size]); } return out; });
  ok(V.every(([n, m, gaps]) => m === n && gaps === 1), 'the bank stands on a column for each tenth owed, two to twelve, all alike and evenly spaced: ' + V.map(v => v[1]).join(' '));
  // in play: the Classes page counts each class, and the numbers sum to the realm's people
  await p.click('#begin'); await p.waitForTimeout(500);
  await p.evaluate(() => strataPanel.open('realm')); await p.waitForTimeout(200);
  await p.evaluate(() => strataPanel.open('realm', 'classes')); await p.waitForTimeout(400);
  const C = await p.evaluate(() => ({ rows: [...document.querySelectorAll('#pane-realm > [data-sub="classes"]:not([hidden]) .cfrows .cfn')].map(x => +x.textContent.replace(/,/g, '')), unit: (document.querySelector('#pane-realm > [data-sub="classes"]:not([hidden]) .cfunit') || {}).textContent || '', people: +document.querySelector('#ticker .res[data-fig="people count"] .v').childNodes[0].textContent.replace(/,/g, '') }));
  const sum = C.rows.reduce((a, x) => a + x, 0);
  ok(C.rows.length >= 2 && /^One figure is [\d,]+ people\./.test(C.unit), `the Classes page counts ${C.rows.length} classes (${C.unit})`);
  ok(Math.abs(sum - C.people) <= Math.max(5, C.people * 0.01), `the rows add up to the realm's people (${sum} against ${C.people})`);
  ok(await p.$('#ticker .cfticker svg.cf') !== null, 'the top bar counts its people in figures');
  // (item 1094) the People tooltip says what one figure stands for, on the bar's own unit, and what the marks mean
  await p.evaluate(() => strataPanel.close()); await p.hover('#ticker .res[data-fig="people count"] .k'); await p.waitForTimeout(900);
  const T = await p.evaluate(() => { const t = document.querySelector('.tip'); return t ? { unit: (t.querySelector('.cfunit') || {}).textContent, figs: t.querySelectorAll('.cfrow > svg.cf use:not(.cfdim)').length, bar: document.querySelectorAll('#ticker .cfticker use:not(.cfdim)').length, key: (t.querySelector('.cfkey') || {}).textContent || '' } : null; });
  ok(T && /^One figure is [\d,]+ people\./.test(T.unit) && T.figs === T.bar, 'the People tooltip counts the same figures as the bar, and says the unit: ' + JSON.stringify(T));
  ok(T && /Tall hat/.test(T.key) && /Cap/.test(T.key) && /Bare head/.test(T.key) && /hungry/.test(T.key) && /Partly dim/.test(T.key), 'it says what the hats, the colour and the dimming mean');
  await p.mouse.move(640, 700);
  // on a question card: where the frame carries the figure the card opens on its cut; where it
  // does not (a build before the credit triangle), nothing is drawn and nothing throws
  const A = await p.evaluate(() => { const F = window.__strata.frame(), reg = F.r.findIndex(r => r.length > 24 && r[20] > 0 && r[24] > 0); return { reg, run: reg < 0 ? '' : STRATA_BENCH.wcAsk('The banks call in their loans', reg), trust: reg < 0 ? '' : STRATA_BENCH.wcAsk('A trust corners the market', reg), none: STRATA_BENCH.wcAsk('The banks call in their loans', 99999) + STRATA_BENCH.wcAsk('No such question', 0), ink: STRATA_BENCH.wcInk('blue', 'red', 'orange') }; });
  if (A.reg >= 0) ok(/class="woodcut"/.test(A.run) && /in 100 of a year/.test(A.run) && /class="woodcut"/.test(A.trust) && /Of ten works/.test(A.trust), 'a bank run and a trust open on their cuts, captioned with the region\'s figures');
  else console.log('skip the frame has no credit figures on this build: the question cuts are not drawn');
  // (item 949) and every other question that has a scene: cut where its figure stands, silent where it does not
  const M = await p.evaluate(() => { const F = window.__strata.frame(), out = {}; for (const t of ['The villages march on the granary', 'A lean year in the villages', 'The works are out', 'Arrivals at the gates', 'Warehouses full, buyers gone', 'The front is giving way', 'A union drive at the works', 'Pamphlets in the hostels', 'The lord\'s mill', 'The plan was missed', 'A province rises against you', 'The lists have reached your desk', 'The townsmen ask for a market', 'The bill has split the capital', 'The delegates want better flats', 'The scissors open', 'Who holds the new fields', 'The millstones are cracked', 'The barns are counted light', 'The town keeps runaways', 'The next works want the same raise', 'The strike fund has a treasurer', 'Two rates at one bench', 'The new works run at half', 'The investors expect it every year', 'The other plants have heard', 'The new managers sign nothing', 'The copyists come home', 'The desks the lists emptied', 'The lottery is called unfair', 'The extra shift is still on the board', 'Ration cards change hands', 'The benches cannot hold the norm', 'A preacher says the land was stolen', 'Investors want more', 'The war chest is empty', 'A lord has fenced the commons', 'The hedges come down', 'A brigade asks for the banner', 'The owners work round the Ten-hour day', 'Rule by decree for the duration', 'The decree outlasts the war.', 'A trading house asks for a quay', 'The rulers ask for arms against the example', 'They remember the names', 'The new delegates do not know the plan', 'They call the remission a custom', 'No strikes while the war lasts', 'The ban outlasts the war.']) { const got = F.r.map((r, i) => STRATA_BENCH.wcAsk(t, i).replace(/src="[^"]*"/, '')); out[t] = [got.filter(h => /class="woodcut"/.test(h) && /<figcaption>[^<]+\.<\/figcaption>/.test(h) && !/NaN|undefined/.test(h)).length, got.filter(h => h === '').length, got.length]; } return out; });
  for (const t in M) ok(M[t][0] + M[t][1] === M[t][2], `"${t}": ${M[t][0]} regions of ${M[t][2]} have the figure and open on a cut, the rest on none`);
  ok(M['A lean year in the villages'][0] > 0 && M['The villages march on the granary'][0] > 0, 'the harvest and the granary are cut from the start');
  for (const t of ['The lord\'s mill', 'The townsmen ask for a market', 'Pamphlets in the hostels', 'A preacher says the land was stolen', 'The war chest is empty', 'The hedges come down', 'A brigade asks for the banner', 'Rule by decree for the duration', 'A trading house asks for a quay', 'They remember the names']) ok(M[t][0] > 0, `"${t}" has its figures from the start`);
  // (items 1013, 1017, 1018) three that wait on a state of the realm: put it in the frame and read the caption
  const Z = await p.evaluate(() => { const F = window.__strata.frame(), s = F.seat, reg = s.region, say = t => (STRATA_BENCH.wcAsk(t, reg).match(/<figcaption>(.*)<\/figcaption>/) || [])[1] || ''; const was = [s.series, s.bill, F.cls]; s.series = [[1, 100], [2, 200], [3, 150]]; s.bill = { progress: 0.25 }; F.cls = [[8, 1, 1, 1, 1, 0, [], [], 0, [5, 8, 20]], [7, 1, 1, 1, 1, 0, [], [], 0, [1, 2, 4]]]; const out = [say('The plan was missed'), say('The bill has split the capital'), say('The delegates want better flats')]; [s.series, s.bill, F.cls] = was; const T = 4, G = 0, pr = [s.market[T][2], s.market[G][2]]; s.market[T][2] = 1.2; s.market[G][2] = 0.8; out.push(say('The scissors open')); s.market[T][2] = 0.8; out.push(say('The scissors open')); [s.market[T][2], s.market[G][2]] = pr; return out; });
  ok(/last 3 years/.test(Z[0]) && /last year's: 150\. The highest is 200\./.test(Z[0]), 'the plan on its hoarding reads the realm\'s last years: ' + Z[0]);
  ok(/Now 10 are lit/.test(Z[1]), 'the clubs are lit as far as the bill has come: ' + Z[1]);
  ok(/it costs 15\./.test(Z[3]) && Z[4] === '', 'the scissors are drawn where they stand open, and not where they do not: ' + Z[3]);
  ok(/8\.00/.test(Z[2]) && /2\.00/.test(Z[2]), 'the flats stand as high as each lives: ' + Z[2]);
  // (items 1036, 1037, 1039, 1042) the same for four more, each at a figure that can be read back
  const Y = await p.evaluate(() => { const F = window.__strata.frame(), s = F.seat, reg = s.region, r = F.r[reg], say = t => (STRATA_BENCH.wcAsk(t, reg).match(/<figcaption>(.*)<\/figcaption>/) || [])[1] || ''; const was = [r[0], r[10], r[22], s.treasury, F.near, F.living]; const out = []; r[0] = 1; r[10] = 0.85; r[22] = 0.3; out.push(say('Investors want more'), say('The owners work round the Ten-hour day')); s.treasury = 23.4; out.push(say('The war chest is empty')); s.treasury = -12; out.push(say('The war chest is empty')); F.living = 1; F.near = [[F.r[0][1], 2, 1, 0, 0, 0, 1.3, 1]]; out.push(say('The rulers ask for arms against the example')); F.near = []; out.push(say('The rulers ask for arms against the example')); [r[0], r[10], r[22], s.treasury, F.near, F.living] = was; return out; });
  ok(/of the twenty shelves, 6 are stacked/.test(Y[0]), 'the strongroom is stacked by the profit: ' + Y[0]);
  ok(/17 have work/.test(Y[1]), 'the machine shop is manned by those who have work: ' + Y[1]);
  ok(/holds 23: a coin in the chest for each/.test(Y[2]) && /12 in debt/.test(Y[3]), 'the war chest holds the treasury: ' + Y[2] + ' / ' + Y[3]);
  ok(/theirs are 13\./.test(Y[4]) && Y[5] === '', 'the border is cut where a commune stands over it, and not where none does: ' + Y[4]);
  ok(A.none === '', 'a question with no scene, or a region with no figures, is not cut');
  ok(/^#|^rgb/.test(A.ink), 'the pigment is one of the pack\'s inks');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  await b.close();
  console.log(failed ? failed + ' failed' : 'all pass');
  process.exit(failed ? 1 : 0);
})();
