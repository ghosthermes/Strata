// Page test, item 994: the first note of the soundtrack is no louder than the same note later. The first song after the page
// opened went through all fifteen sets' paths at once for a moment, because each path was made open and only then eased shut.
// Each set opens in two pages on the same dice: in one the song begins as the paths are made, in the other the paths are made
// first and left to settle. The two first notes are recorded and compared; nothing else differs between the pages.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/firstnote.js [page.html] [set ...]
const path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(process.argv[2] || path.resolve(__dirname, '../../out/game/strata.html')) + '?bench&noahead';
const MOST = 2;   // dB
let failed = 0;
const check = (n, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '  got ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const note = async (set, settle) => {
    const ctx = await b.newContext({ viewport: { width: 640, height: 400 } }), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    // (the page's own music stays off, so nothing plays before the recorder stands)
    await p.addInitScript(() => localStorage.setItem('strata-sound', JSON.stringify({ on: true, tune: false, bass: false, pad: false, amb: false, hover: false })));
    await p.goto(PAGE); await p.waitForFunction(() => window.StrataSound && StrataSound.Music && document.getElementById('begin'), null, { timeout: 120000 });
    const level = await p.evaluate(async ([set, settle]) => {
      const S = StrataSound, M = S.Music, wait = ms => new Promise(r => setTimeout(r, ms));
      if (!S.ctx) S.boot(); const A = S.ctx; await A.resume(); await wait(500);
      // (a script node: a worklet will not load in a page opened from a file)
      const tap = A.createScriptProcessor(4096, 2, 1), rec = []; let on = false; tap.onaudioprocess = e => { if (on) rec.push([0, 1].map(c => e.inputBuffer.getChannelData(c).slice())); }; S.nodes.mus.connect(tap).connect(A.destination);
      let r = 7; Math.random = () => (r = (r * 16807) % 2147483647) / 2147483647;   // the room is made of the same noise in both pages
      M.use(set); if (settle) { M.play(null); await wait(1818); }   // (one full sweep of the chorus, 0.55 a second, so that it stands where it stood)
      on = true; M.play('menu'); Math.random = () => 0.37; await wait(2000); on = false;
      // the loudest fifth of a second in the 0.45 s from the first sound on
      const xs = [0]; for (const c of rec) for (let i = 0; i < c[0].length; i++) xs.push(xs[xs.length - 1] + (c[0][i] * c[0][i] + c[1][i] * c[1][i]) / 2);
      const n = Math.round(A.sampleRate * 0.2), from = xs.findIndex(x => x > 1e-6); if (from < 0) return null;
      const end = Math.min(xs.length, from + (A.sampleRate * 0.45 | 0)); let top = 0; for (let i = from + n; i < end; i += 64) top = Math.max(top, xs[i] - xs[i - n]);
      return top > 0 ? 10 * Math.log10(top / n) : null;
    }, [set, settle]);
    await ctx.close(); return { level, errs };
  };
  const one = async set => {
    const [fresh, later] = await Promise.all([note(set, false), note(set, true)]), by = fresh.level - later.level;
    check(set + ': the first note after the page opens is within ' + MOST + ' dB of the same note on settled paths (' + by.toFixed(1) + ' dB)', fresh.level !== null && later.level !== null && Math.abs(by) < MOST, [fresh.level, later.level]);
    check(set + ': no page errors', !fresh.errs.length && !later.errs.length, [fresh.errs, later.errs]);
  };
  for (const set of process.argv.length > 3 ? process.argv.slice(3) : ['band', 'hall', 'haze', 'handheld']) await one(set);
  await b.close(); process.exit(failed ? 1 : 0);
})();
