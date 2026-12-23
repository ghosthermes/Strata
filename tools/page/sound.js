// Page test: sound (items 434-438). Thesis: the realm is heard, in one key its figures set, with
// each order's own voice. Counter: sound that fails silently, plays the whole world's news, or
// cannot be turned off is worse than none. Synthesis: the engine loads; the Sound card is on the
// start card and in the menu, and its settings are kept; a year of play pitches the key from the
// player's realm and closes the year once; what is heard is only the player's realm, never two
// stings in one breath; and switching sound off stops the music layers.
//
// Run after `cargo run --release --bin strata -- game`:  node tools/page/sound.js
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '../../out/game/strata.html') + '?bench&turbo';

let failed = 0;
const ok = (good, what) => { console.log((good ? 'ok   ' : 'FAIL ') + what); if (!good) failed++; };

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(PAGE);
  await p.waitForSelector('#begin', { timeout: 60000 });
  await p.click('[data-era="160"]'); await p.waitForSelector('#begin', { timeout: 60000 });
  ok(await p.evaluate(() => !!window.StrataSound && Object.keys(StrataSound.INSTR).length >= 20), 'the sound engine is on the page');
  ok(!!(await p.$('#soundbtn')), 'the start card has a Sound button');
  await p.evaluate(() => { const d = document.querySelector('details.setup'); if (d) d.open = true; }); await p.click('#soundbtn'); await p.waitForTimeout(100);
  ok(!!(await p.$('#snd-on')) && !!(await p.$('#snd-bass')) && !!(await p.$('#snd-vol')), 'the Sound card holds sound, volume and bassline');
  await p.click('#snd-hover'); await p.click('#snd-back');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('strata-sound')).hover === false), 'a sound setting is kept on this device (hover ticks, on by default, turned off)');
  await p.evaluate(() => { window.__heard = []; StrataSound.hooks.play = i => __heard.push([i.id, performance.now()]); });
  await p.click('#begin'); await p.waitForTimeout(400);
  for (let i = 0; i < 4 && !(await p.$eval('#card', c => c.hidden)); i++) { const go = await p.$('#card #goon'); if (go) await go.click().catch(() => {}); else await p.keyboard.press('Escape'); await p.waitForTimeout(200); }
  const y0 = await p.evaluate(() => __strata.frame().y);
  const card = async () => { for (let i = 0; i < 4 && !(await p.$eval('#card', c => c.hidden)); i++) { const go = await p.$('#card #goon'); if (go) await go.click().catch(() => {}); else await p.keyboard.press('Escape'); await p.waitForTimeout(150); } };
  await p.click('#speed [data-s="4"]'); await p.click('#play');
  for (let t = 0; t < 400 && (await p.evaluate(() => __strata.frame().y)) < y0 + 1; t++) {
    await p.waitForTimeout(150);
    if (!(await p.$eval('#card', c => c.hidden))) { await card(); if (await p.$eval('#play', x => x.getAttribute('aria-pressed') !== 'true')) await p.click('#play').catch(() => {}); }
  }
  if (await p.$eval('#play', x => x.getAttribute('aria-pressed') === 'true')) await p.click('#play');
  await card();
  const st = await p.evaluate(() => ({ y: __strata.frame().y, mop: StrataSound.S.mop, mode: StrataSound.S.mode, v: StrataSound.S.v, prev: StrataSound.S.prev, layers: StrataSound.layers, tune: StrataSound.Music.playing, heard: __heard }));
  console.log('note ' + (st.y - y0) + ' years, ' + st.mop + ', ' + st.mode + ', heard ' + st.heard.map(h => h[0]).join(' '));
  ok(['lords', 'capital', 'council', 'directorate'].includes(st.mop), 'the voice follows the realm\'s order');
  ok(st.y >= y0 + 1 && st.prev != null && st.heard.some(h => h[0] === 'yearend'), 'a year passes and its end is read into the key and heard (' + (st.y - y0) + ' years)');
  ok(st.tune === 'order' || (st.layers.bass && st.layers.pad), 'music plays once the game begins: the soundtrack, or the bassline and pad without it');
  // (interface sounds are not event stings: the coin and ratchet sounds of item 698 are of that family and may land beside one)
  const uiSounds = await p.evaluate(() => Object.keys(StrataSound.INSTR).filter(k => StrataSound.INSTR[k].family === 'ui'));
  const stings = st.heard.filter(h => !['select', 'back', 'tab', 'menu', 'hover', 'yearend', 'shift', 'warning'].includes(h[0]) && !uiSounds.includes(h[0]));
  ok(stings.every((h, k) => k === 0 || h[1] - stings[k - 1][1] >= 1400), 'no two event stings land in one breath (' + stings.length + ' heard)');
  await p.click('#menubtn'); await p.waitForTimeout(100);
  ok(!!(await p.$('#m-sound')), 'the menu has a Sound entry');
  await p.click('#m-sound'); await p.click('#snd-on'); await p.waitForTimeout(100);
  await p.waitForTimeout(1200);
  ok(await p.evaluate(() => !StrataSound.layers.bass && !StrataSound.layers.pad && StrataSound.Music.playing == null), 'switching sound off stops the music');
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs[0] : ''));
  await b.close();
  process.exit(failed ? 1 : 0);
})();
