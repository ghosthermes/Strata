// Page test: the soundtrack (items 701-705). Thesis: the title menu has a theme and every order a
// piece of its own, played live. Counter: a tune written wrong plays wrong for ever, a tune that
// keeps playing after sound is switched off is a fault, and a theme that changes with the player
// must start plain and must keep what it knows on the device. Synthesis: every piece reads cleanly
// and holds no long note off its chord; the theme plays before a game begins and the order's piece
// after; a year's end is written to the ear; the Sound card's soundtrack box stops the tune and
// hands the bass and pad back to the old layers; no history means no colours.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/music.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench&turbo';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = [], asked = []; p.on('pageerror', e => errs.push(e.message)); p.on('request', q => { if (!/^(file|data|blob):/.test(q.url())) asked.push(q.url()); });
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  const bad = await p.evaluate(() => StrataSound.Music.check());
  ok(bad.length === 0, 'every piece reads cleanly and holds no long note off its chord' + (bad.length ? ': ' + bad.join('; ') : ''));
  ok(await p.evaluate(() => ['menu', 'lords', 'capital', 'council', 'directorate', 'furrows', 'lamplight', 'rivers', 'keep', 'war', 'lament', 'rising', 'harvest'].every(k => StrataSound.Music.PIECES[k] && StrataSound.Music.PIECES[k].name)), 'nine songs: a title theme, one for each order, and one each for war, want, unrest and plenty');
  const plain = await p.evaluate(() => StrataSound.Music.lean(null));
  ok(['lords', 'capital', 'council', 'directorate', 'war', 'want', 'plenty'].every(k => plain[k] === 0) && plain.tempo === 1 && plain.key === 0, 'with no history the title theme is the plain theme');
  const lean = await p.evaluate(() => [StrataSound.Music.lean({ n: 5, o: { lords: 0, capital: 1, council: 0, directorate: 0 }, war: 1, want: 0, unrest: 0, plenty: 0, key: 3 }), StrataSound.Music.lean({ n: 200, o: { lords: 0, capital: 1, council: 0, directorate: 0 }, war: 1, want: 0, unrest: 0, plenty: 0, key: 3 })]);
  ok(lean[0].capital > 0 && lean[0].capital < 0.15 && lean[1].capital === 1 && lean[1].lords === 0 && lean[1].key === 2, 'the theme leans slowly: five years barely colour it, two hundred colour it fully (' + lean[0].capital.toFixed(2) + ', ' + lean[1].capital + ')');
  await p.mouse.click(5, 5); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => StrataSound.Music.playing === 'menu'), 'the title theme plays before a game begins');
  ok(await p.evaluate(() => !StrataSound.layers.bass && !StrataSound.layers.pad), 'the old bass and pad stay out while the theme plays');
  await p.click('#begin'); await p.waitForTimeout(400);
  const card = async () => { for (let i = 0; i < 4 && !(await p.$eval('#card', c => c.hidden)); i++) { const go = await p.$('#card #goon'); if (go) await go.click().catch(() => {}); else await p.keyboard.press('Escape'); await p.waitForTimeout(150); } };
  await card();
  const y0 = await p.evaluate(() => __strata.frame().y);
  await p.click('#speed [data-s="4"]'); await p.click('#play');
  for (let t = 0; t < 400 && (await p.evaluate(() => __strata.frame().y)) < y0 + 1; t++) {
    await p.waitForTimeout(150);
    if (!(await p.$eval('#card', c => c.hidden))) { await card(); if (await p.$eval('#play', x => x.getAttribute('aria-pressed') !== 'true')) await p.click('#play').catch(() => {}); }
  }
  if (await p.$eval('#play', x => x.getAttribute('aria-pressed') === 'true')) await p.click('#play');
  await card(); await p.waitForTimeout(1200);
  const st = await p.evaluate(() => ({ id: StrataSound.Music.playing, piece: StrataSound.Music.state.song, mop: StrataSound.S.mop, set: StrataSound.Music.set, ear: JSON.parse(localStorage.getItem('strata-ear') || 'null'), layers: StrataSound.layers }));
  ok(st.id === 'order' && st.piece === st.mop, 'in play the first song is the piece of the realm\'s own order (' + st.piece + ')');
  ok(await p.evaluate(() => { const M = StrataSound.Music; return Object.keys(M.SETS).every(k => Object.keys(M.PIECES).every(id => M.LEVELS[k] && M.LEVELS[k][id] > 0.2 && M.LEVELS[k][id] < 3.1)); }), 'every song has a measured level on every set');
  const bpm = await p.evaluate(() => { const M = StrataSound.Music, s = M.state, a = s.bpm; M.haste(1); const held = s.bpm; return { a, held, goalUp: true }; });
  ok(bpm.a % 5 === 0 && bpm.a >= 60 && bpm.a <= 135 && bpm.held === bpm.a, 'the pace sits on a step of five (' + bpm.a + ' beats a minute) and haste does not move it mid-round');
  ok(await p.evaluate(() => { const M = StrataSound.Music, marks = Object.keys(M.SETS).map(k => M.SETS[k].icon); return marks.every(h => /^[0-9A-F]{16}$/.test(h)) && new Set(marks).size === marks.length && M.icon('band').includes('<rect'); }), 'every set has its own mark');
  const riffs = await p.evaluate(() => { const M = StrataSound.Music, S = StrataSound.S, keep = JSON.stringify(S.v), dirWas = S.lastDir, bad = []; let n = 0; const seen = new Set();
    for (const id in M.PIECES) { const pc = M.PIECES[id]; for (const sec in pc.sec) pc.sec[sec].forEach((spec, bar) => { for (let k = 0; k < 12; k++) {
      Object.assign(S.v, { prosperity: (k * 37) % 100, hunger: (k * 53) % 100, stability: (k * 71) % 100, war: k % 3 ? 5 : 80, industry: (k * 29) % 100 }); S.lastDir = k % 3 - 1;
      const m = M.motion(), rb = M.riffBar(pc, sec, bar, m, k); if (!rb) continue; n++; const str = JSON.stringify(rb); seen.add(id + sec + bar + str);
      if (rb.reduce((a, e) => a + e[2], 0) !== pc.spb) bad.push(id + ': a bar of the wrong length');
      for (const [at, d, len] of rb) { const c = Array.isArray(spec) ? spec[at < pc.spb / 2 ? 0 : 1] : spec, rel = (((d - c) % 7) + 7) % 7; if (len >= pc.spb / 4 && ![0, 2, 4].includes(rel)) bad.push(id + ': ' + d + ' held over chord ' + c); }
      if (JSON.stringify(M.riffBar(pc, sec, bar, m, k)) !== str) bad.push(id + ': not the same riff from the same realm'); } }); }
    Object.assign(S.v, JSON.parse(keep)); S.lastDir = dirWas; return { n, kinds: seen.size, bad: bad.slice(0, 3) }; });
  ok(riffs.n > 1000 && riffs.bad.length === 0 && riffs.kinds > riffs.n * 0.8, 'riffs made as they play fit their bar and chord, repeat for the same realm and differ across realms (' + riffs.n + ' made, ' + riffs.kinds + ' kinds)' + (riffs.bad.length ? ': ' + riffs.bad[0] : ''));
  ok(st.set === 'band', "a new player hears the Workers' band set");
  const turn = await p.evaluate(() => { const M = StrataSound.Music, s = M.state; M.force({ war: true }); s.turns = 1; s.fresh = true; return new Promise(r => { const t0 = Date.now(); const id = setInterval(() => { if (s.song === 'war' || Date.now() - t0 > 8000) { clearInterval(id); M.force(null); r(s.song); } }, 50); }); });
  ok(turn === 'war', 'at war, the war song takes its turn after the order\'s piece');
  // nothing sets a condition by hand in the game: the figures the game hands the sound engine bring each song in
  await p.evaluate(() => { const b = document.querySelector('#pausebtn, #pause'); if (b && typeof timer !== 'undefined' && timer) b.click(); });
  for (const [song, fig] of [['war', { war: 80 }], ['lament', { war: 5, hunger: 75 }], ['rising', { war: 5, hunger: 20, stability: 20 }], ['harvest', { war: 5, hunger: 10, stability: 70, prosperity: 85 }]]) {
    const got = await p.evaluate((fig) => { const M = StrataSound.Music, s = M.state; M.hold(0); StrataSound.setFigures(fig); s.turns = 1; s.fresh = true; return new Promise(r => { const t0 = Date.now(); const id = setInterval(() => { StrataSound.setFigures(fig); if (s.song !== s.mop && s.song !== null && s.fresh === false || Date.now() - t0 > 9000) { clearInterval(id); r({ song: s.song, forced: !!s.force }); } }, 50); }); }, fig);
    ok(got.song === song && !got.forced, 'the realm\'s own figures (' + JSON.stringify(fig) + ') bring in ' + song + ' with nothing set by hand');
  }
  await p.evaluate(() => StrataSound.setFigures({ war: 5, hunger: 20, stability: 60, prosperity: 60 }));
  // (item 920) mid-game the music holds its reading: a condition waits for the top of a round and 45 seconds, the key for a song's top and 90
  const held = await p.evaluate(async () => {
    const M = StrataSound.Music, S = StrataSound.S, st = M.state, wait = (ms) => new Promise((r) => setTimeout(r, ms));
    M.hold(); st.heard = null; M.jump(0); await wait(400);
    const first = { war: st.w.war, tonic: st.heard.tonic === S.tonic };
    const key0 = st.heard.tonic; S.tonic = key0 + 2; StrataSound.setFigures({ war: 90, hunger: 20, stability: 60, prosperity: 60 }); S.tonic = key0 + 2;
    M.jump(0); await wait(400);
    const soon = { war: st.w.war, key: st.ctx.tonic - M.SETS[M.set].shift === key0 };
    st.heard.at -= 46; M.jump(1); await wait(400);
    const later = { war: st.w.war, key: st.heard.tonic === key0 };
    st.heard.keyAt -= 91; M.jump(st.piece.loop || 0); await wait(400);
    const last = { key: st.heard.tonic === S.tonic };
    StrataSound.setFigures({ war: 5, hunger: 20, stability: 60, prosperity: 60 }); st.heard = null; M.jump(0); await wait(300);
    return { first, soon, later, last, cleared: st.w.war };
  });
  ok(held.first.war === 0 && held.first.tonic && held.soon.war === 0 && held.soon.key, 'mid-game a war that has just begun and a key that has just moved do not change the tune at once');
  ok(held.later.war === 1 && held.later.key && held.last.key && held.cleared === 0, 'the war is taken up at the top of a round after 45 seconds, the key where the song begins again after 90 (' + JSON.stringify(held) + ')');
  ok(st.ear && st.ear.n >= 1 && Math.abs(Object.values(st.ear.o).reduce((a, x) => a + x, 0) - 1) < 1e-6, 'a year\'s end is written to the ear on this device (' + (st.ear ? st.ear.n : 0) + ' years)');
  await p.click('#menubtn'); await p.waitForTimeout(100); await p.click('#m-sound');
  ok(!!(await p.$('#snd-tune')) && !!(await p.$('#snd-el-tune')), 'the Sound card holds a soundtrack box and its level');
  ok((await p.$$('#snd-kit option')).length === 15 && (await p.$eval('#snd-kit', e => e.value)) === 'band', "in a game, the menu's Sound card lists all fifteen sets, the band chosen");
  // (item 809) the breather: parts leave a kind at a time at the top of a round, war brings them back
  const breath = await p.evaluate(async () => {
    const M = StrataSound.Music, st = M.state, wait = (ms) => new Promise((r) => setTimeout(r, ms)), kinds = () => st.on.map((n) => st.piece.parts[n].k);
    const top = async () => { M.jump(st.sec); await wait(400); return { thin: st.thin, on: st.on.slice(), kinds: kinds() }; };
    const out = { id: st.id, full: await top() };
    st.restAt = 1e-6; st.restGoal = 0;                 // (the full stretch is over)
    out.one = await top(); out.two = await top(); out.three = await top(); out.held = await top();
    out.quiet = { riff: st.riff, rbar: !!st.rbar };
    M.force({ war: true }); out.war = await top(); M.force(null);
    out.next = st.restAt - StrataSound.ctx.currentTime;
    const songs = {}; M.rest(true, true);
    for (const id of Object.keys(M.PIECES)) for (const k of ['band', 'handheld']) { M.use(k); st.piece = M.PIECES[id]; for (let sec = 0; sec < M.PIECES[id].form.length; sec++) { st.sec = sec; st.bar = 0; st.id = id; st.song = id; try { M.peek(); } catch (e) { songs[id + '/' + k + '/' + sec] = 'threw ' + e.message; continue; } const ks = kinds(); if (!st.on.length || ks.some((x) => x !== 'pad' && x !== 'mel') || ks.filter((x) => x === 'mel').length > (k === 'handheld' ? 2 : 1)) songs[id + '/' + k + '/' + sec] = st.on.join(); } }
    M.rest(null, true); M.use('band'); st.id = 'order'; st.song = null; st.fresh = true; st.sec = 0; st.bar = 0; st.step = 0;
    return Object.assign(out, { songs });
  });
  ok(breath.id === 'order' && breath.full.thin === 0 && breath.one.thin === 1 && !breath.one.kinds.includes('drum') && !breath.one.kinds.includes('arp') && breath.two.thin === 2 && !breath.two.kinds.includes('bass') && breath.three.thin === 3 && breath.held.thin === 3, 'in a game the breather takes the parts out a kind at a time, each at the top of a round (' + [breath.full, breath.one, breath.two, breath.three].map((x) => x.on.length).join(' > ') + ' parts)');
  ok(breath.three.on.length >= 1 && breath.three.on.length <= 2 && breath.three.kinds.every((k) => k === 'pad' || k === 'mel') && !breath.quiet.riff && !breath.quiet.rbar, 'what is left is the pad and one middle voice, with no riff (' + breath.three.on.join(', ') + ')');
  ok(breath.war.thin === 0 && breath.war.on.length >= breath.full.on.length && breath.war.on.length > breath.three.on.length && breath.next > 500, 'a war brings every part back at the next round, and the next breather is nine minutes off or more');
  ok(Object.keys(breath.songs).length === 0, 'every round of every song thins to a pad and a middle voice, on a set with a pad and on one without' + (Object.keys(breath.songs).length ? ': ' + JSON.stringify(breath.songs).slice(0, 300) : ''));
  await p.waitForTimeout(600);
  ok(await p.evaluate(() => StrataSound.Music.playing === 'order' && StrataSound.Music.state.thin === 0), 'and the game\'s music plays on, full');
  // (item 808) the seconds each set is heard, and the order of the buttons
  const heard = await p.evaluate(() => __strata.kitHeard());
  ok(heard.band && heard.band[0] >= 1 && heard.band[1] === 0 && Object.keys(heard).length === 1, 'the seconds a set is heard are counted for the game, a drawn set not as a chosen one (' + JSON.stringify(heard) + ')');
  const plainOrder = await p.evaluate(() => [__strata.kitRank().order.join(), Object.keys(StrataSound.Music.SETS).join(), __strata.kitRank().known]);
  ok(plainOrder[0] === plainOrder[1] && plainOrder[2] === false, 'with no sums on the device the sets keep the order they were written in');
  await p.evaluate(() => localStorage.setItem('strata-kit-rank', JSON.stringify({ at: Date.now(), sets: { tape: { secs: 3000, chosen: 0 }, haze: { secs: 2000, chosen: 1500 }, band: { secs: 1000, chosen: 0 }, nosuch: { secs: 9e9, chosen: 0 } } })));
  await p.click('#snd-stk'); await p.waitForTimeout(100);
  const ranked = await p.evaluate(() => ({ order: [...document.querySelectorAll('#stksets [data-set]')].map(x => x.dataset.set), figs: [...document.querySelectorAll('#stksets [data-set] small.fig')].map(x => x.textContent), note: !!document.querySelector('.stkrank'), back: document.querySelector('#stkback').getBoundingClientRect().bottom < 720 }));
  ok(ranked.order.slice(0, 4).join() === 'haze,tape,band,cart' && ranked.order.length === 15 && ranked.figs.join() === '56%,33%,11%' && ranked.note && ranked.back, 'with sums, the set buttons stand in order of hours logged, a chosen hour weighing three, each with its share (' + ranked.order.slice(0, 3).join() + ' ' + ranked.figs.join() + ')');
  ok((await p.$$('#card [data-song]')).length === 13 && (await p.$$('#card [data-set]')).length === 15 && (await p.$$('#card [data-cond], #stkmood')).length === 0, 'the Sound card opens the soundtrack playground: thirteen songs, fifteen sets, no switch for a condition');
  await p.click('#card [data-song="lament"]'); await p.click('#card [data-set="hall"]'); await p.waitForTimeout(2200);
  ok(await p.evaluate(() => StrataSound.Music.playing === 'lament' && StrataSound.Music.set === 'hall' && document.querySelectorAll('#stklayers li.on').length >= 2), 'a song picked there plays, on the set picked, and its sounding parts are lit');
  await p.click('#stkback'); await p.waitForTimeout(1500);
  ok(await p.evaluate(() => StrataSound.Music.playing === 'order' && !!document.querySelector('#snd-tune')), 'Back returns to the Sound card and the game\'s own music');
  await p.click('#snd-tune'); await p.waitForTimeout(1300);
  ok(await p.evaluate(() => StrataSound.Music.playing == null && StrataSound.layers.bass && StrataSound.layers.pad), 'the soundtrack box stops the tune and the old bass and pad take over');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('strata-sound')).tune === false), 'the choice is kept on this device');
  await p.click('#snd-tune'); await p.click('#snd-on'); await p.waitForTimeout(1300);
  ok(await p.evaluate(() => StrataSound.Music.playing == null && !StrataSound.layers.bass), 'switching sound off stops the soundtrack');
  // a second launch: a set other than the last, unless the lock is on
  const launch = async (edit) => { await p.evaluate(edit); await p.reload(); await p.waitForFunction(() => window.StrataSound && StrataSound.Music, null, { timeout: 60000 }); await p.mouse.click(5, 5); await p.waitForTimeout(800); return p.evaluate(() => ({ last: localStorage.getItem('strata-kit-last'), set: StrataSound.Music.set, ctx: !!StrataSound.ctx })); };
  const second = await launch(() => { const s = JSON.parse(localStorage.getItem('strata-sound')); s.on = true; s.tune = true; delete s.kit; delete s.lock; localStorage.setItem('strata-sound', JSON.stringify(s)); localStorage.setItem('strata-kit-last', 'band'); });
  ok(second.ctx && second.set !== 'band' && second.last === second.set, 'a second launch draws another set of instruments (' + second.set + ')');
  const locked = await launch(() => { const s = JSON.parse(localStorage.getItem('strata-sound')); s.kit = 'haze'; s.lock = true; localStorage.setItem('strata-sound', JSON.stringify(s)); });
  ok(locked.set === 'haze', 'with the lock on, the chosen set is kept across launches');
  const old = await launch(() => { const s = JSON.parse(localStorage.getItem('strata-sound')); s.kit = 'hall'; delete s.lock; localStorage.setItem('strata-sound', JSON.stringify(s)); });
  ok(old.set === 'hall', 'a set chosen before there was a lock is kept');
  ok(asked.length === 0, 'a copy off itch asks the network for nothing' + (asked.length ? ': ' + asked[0] : ''));
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
