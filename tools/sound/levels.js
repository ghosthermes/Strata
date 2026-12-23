#!/usr/bin/env node
// Measures every song on every instrument set and prints the table of gains that brings each
// to one loudness at the master (LEVELS in page/29-music.js). Plays the bench page in a headless
// browser: the fullest round of each song, with no condition of the realm, for a few seconds.
//   node tools/sound/bench.js && node tools/sound/levels.js [--write] [set ...]
// --write puts the table into 29-music.js (merging with what is there when sets are named).
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const TARGET = 0.036, LOW = 0.35, HIGH = 3;
const SRC = path.resolve(__dirname, '../../crates/cli/assets/page/29-music.js');
(async () => {
  const args = process.argv.slice(2), write = args.includes('--write'), only = args.filter((a) => !a.startsWith('--'));
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage(); p.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
  await p.goto('file://' + path.resolve(__dirname, '../../out/sound/soundtrack-bench.html'));
  await p.click('#menu');
  await p.evaluate(() => { const M = StrataSound.Music; M.norm(false); M.profile(M.PLAIN); M.force({}); window.an = StrataSound.tap(); window.buf = new Float32Array(2048);
    window.meter = (ms) => new Promise((r) => { let sq = 0, n = 0; const t0 = performance.now(); const id = setInterval(() => { an.getFloatTimeDomainData(buf); for (const x of buf) { sq += x * x; n++; } if (performance.now() - t0 > ms) { clearInterval(id); r(Math.sqrt(sq / n)); } }, 30); }); });
  const { sets, pieces } = await p.evaluate(() => ({ sets: Object.keys(StrataSound.Music.SETS), pieces: Object.fromEntries(Object.entries(StrataSound.Music.PIECES).map(([k, pc]) => [k, Math.max(0, pc.form.map((f) => f.p === '*').lastIndexOf(true))])) }));
  const out = {};
  for (const k of only.length ? only : sets) { out[k] = {};
    for (const id in pieces) {
      await p.evaluate(([k, id]) => { const M = StrataSound.Music; M.use(k); M.play(id); }, [k, id]);
      // the old song fades before the new one begins: wait until it is this song that plays, then go to its fullest round
      await p.waitForFunction((id) => { const M = StrataSound.Music; return M.state.id === id && M.state.piece === M.PIECES[id]; }, id, { timeout: 20000 });
      await p.evaluate((n) => StrataSound.Music.jump(n), pieces[id]); await p.waitForTimeout(2500);
      const rms = await p.evaluate(() => meter(4500)); out[k][id] = Math.round(Math.min(HIGH, Math.max(LOW, TARGET / Math.max(rms, 1e-5))) * 100) / 100;
    }
    console.log(k + ': ' + JSON.stringify(out[k]));
  }
  await b.close();
  if (write) { let s = fs.readFileSync(SRC, 'utf8'); const m = s.match(/\/\/ levels: begin\n\s*const LEVELS = (\{[\s\S]*?\});\n\s*\/\/ levels: end/); const was = only.length ? JSON.parse(m[1].replace(/(\w+):/g, '"$1":')) : {}; Object.assign(was, out);
    const body = '{\n' + Object.entries(was).map(([k, r]) => '    ' + k + ': { ' + Object.entries(r).map(([i, g]) => i + ': ' + g).join(', ') + ' }').join(',\n') + '\n  }';
    fs.writeFileSync(SRC, s.replace(m[0], '// levels: begin\n  const LEVELS = ' + body + ';\n  // levels: end')); console.log('wrote the table for ' + Object.keys(was).length + ' sets'); }
})();
