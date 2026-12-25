// Page test, item 994: no sound without a cause on the page. Raven heard a faint beep now and then that answered nothing on
// screen. The ambience played small notes of its own, and a card that opened under a resting pointer ticked as if touched.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/unasked.js [page.html]
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(process.argv[2] || path.resolve(__dirname, '../../out/game/strata.html')) + '?bench&noahead';
let failed = 0;
const check = (n, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  got ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => localStorage.setItem('strata-sound', JSON.stringify({ on: true, tune: false, bass: false, pad: false, amb: false, hover: true })));
  await p.goto(PAGE); await p.waitForFunction(() => window.StrataSound && document.getElementById('begin'), null, { timeout: 120000 });
  const n = await p.evaluate(async () => {
    const S = StrataSound, wait = ms => new Promise(r => setTimeout(r, ms)), out = {}; if (!S.ctx) S.boot(); await S.ctx.resume();
    S.ambience(true); let made = 0; const A = S.ctx, o = A.createOscillator, s = A.createBufferSource;
    A.createOscillator = function () { made++; return o.call(A); }; A.createBufferSource = function () { made++; return s.call(A); };
    for (const m of ['lords', 'capital', 'council', 'directorate']) { S.setMop(m); S.setFigures({ war: 5, industry: 75 }); made = 0; await wait(5000); out[m] = made; }
    S.setFigures({ war: 80 }); made = 0; await wait(5000); out.war = made; S.ambience(false); return out;
  });
  check('the ambience strikes no notes of its own under any order', ['lords', 'capital', 'council', 'directorate'].every(m => n[m] === 0), n);
  check('its drums still sound while the realm is at war', n.war > 0, n);
  await p.mouse.move(640, 300); await p.waitForTimeout(300);
  await p.evaluate(() => {
    window.ticks = 0; const q = StrataSound.play; StrataSound.play = function (id) { if (id === 'hover') ticks++; return q.apply(this, arguments); };
    const x = document.createElement('button'); x.id = 'landed'; x.textContent = 'x'; x.style.cssText = 'position:fixed;left:540px;top:250px;width:200px;height:100px;z-index:99999'; document.body.append(x);
    window.entered = 0; x.addEventListener('pointerover', () => entered++);
  });
  await p.waitForTimeout(1200); const still = await p.evaluate(() => [entered, ticks]);
  check('a button that opens under a resting pointer does not tick', still[0] > 0 && still[1] === 0, still);
  await p.mouse.move(640, 600); await p.evaluate(() => { ticks = 0; }); await p.mouse.move(640, 300);
  check('a button the pointer goes to still ticks', await p.evaluate(() => ticks) === 1, null);
  check('no page errors', errs.length === 0, errs);
  await b.close(); process.exit(failed ? 1 : 0);
})();
