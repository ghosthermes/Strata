// The soundtrack bench (items 701-705): one page that plays the title theme and each order's piece
// with the game's own engine, for listening outside the game. It is cut from the page's two sound
// files, so the bench can never drift from what the game plays.
//   node tools/sound/bench.js        # writes out/sound/soundtrack-bench.html
const fs = require('fs'), path = require('path');
const at = (...p) => path.resolve(__dirname, '../..', ...p);
const snd = fs.readFileSync(at('crates/cli/assets/page/20-sound.js'), 'utf8');
const mus = fs.readFileSync(at('crates/cli/assets/page/29-music.js'), 'utf8');
const cut = (s, a, b, what) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('cannot find ' + what); return s.slice(i, j + b.length); };
const engine = cut(snd, '(function (root) {', "})(typeof window !== 'undefined' ? window : globalThis);", 'the sound engine');
const music = cut(mus, '(function (root) {', "})(typeof window !== 'undefined' ? window : globalThis);", 'the music player');
const page = fs.readFileSync(path.join(__dirname, 'bench.html'), 'utf8').replace('/*ENGINE*/', () => engine).replace('/*MUSIC*/', () => music);
fs.mkdirSync(at('out/sound'), { recursive: true });
fs.writeFileSync(at('out/sound/soundtrack-bench.html'), page);
console.log('wrote out/sound/soundtrack-bench.html (' + Math.round(page.length / 1024) + ' KB)');
