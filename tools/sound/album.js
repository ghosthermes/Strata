#!/usr/bin/env node
// The soundtrack as files: each song played by the game's own engine into an offline
// audio context, so a track is the live synth and not a recording of a speaker, and a busy
// computer cannot make it stutter. Thesis: the music is made live, so a file of it is a lesser
// thing. Counter: people ask for a soundtrack they can carry. Synthesis: one take of each song,
// each on a set that suits it, whole rounds of its form, ended where the form ends.
//   node tools/sound/bench.js && node tools/sound/album.js [track numbers]
// The age is the 16-bit one, which is what the game opens on.
// Writes out/sound/album/NN Title.flac and .mp3 (needs ffmpeg).
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../..'), OUT = path.join(ROOT, 'out/sound/album'), RATE = 44100, LEAST = 120, TAIL = 6, LEAD = 2;
// song, instrument set, the mood its scale is read in, the realm's conditions
const TRACKS = [
  ['menu', 'band', 'minor', {}], ['lords', 'hall', 'minor', {}], ['furrows', 'crystal', 'major', {}], ['harvest', 'band', 'major', { plenty: 1 }],
  ['capital', 'arcade', 'major', {}], ['lamplight', 'disc', 'major', {}], ['rivers', 'canvas', 'major', {}], ['rising', 'tracker', 'minor', { unrest: 1 }],
  ['council', 'tape', 'minor', {}], ['directorate', 'card', 'minor', {}], ['war', 'dungeon', 'minor', { war: 1 }], ['lament', 'box', 'minor', { hunger: 1 }],
  ['keep', 'neon', 'minor', {}], ['menu', 'haze', 'minor', {}]
];
const sh = (a) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-y', ...a], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr.slice(-800)); return r.stderr; };
async function track(b, i) {
  const [id, set, mode, on] = TRACKS[i], p = await b.newPage(); p.on('pageerror', (e) => { console.error('track ' + (i + 1) + ': ' + e.message); process.exitCode = 1; });
  // the engine asks for an AudioContext and a clock: it gets an offline one, and a clock turned by the rendering itself
  await p.addInitScript(([rate, secs]) => {
    const ticks = window.__ticks = [], si = window.setInterval; window.setInterval = (f, ms) => (ms === 40 ? (ticks.push(f), -ticks.length) : si(f, ms)); const ci = window.clearInterval; window.clearInterval = (n) => { if (n < 0) ticks[-n - 1] = null; else ci(n); };
    window.AudioContext = class extends OfflineAudioContext { constructor() { super(2, rate * secs, rate); window.__ac = this; } get state() { return 'running'; } resume() { return Promise.resolve(); } go() { return super.resume(); } };
  }, [RATE, 200]);
  await p.goto('file://' + path.join(ROOT, 'out/sound/soundtrack-bench.html'));
  const got = await p.evaluate(async ([id, set, mode, on, least, tail, lead, rate]) => {
    const S = StrataSound, M = S.Music; S.boot(); const ac = window.__ac; await new Promise((r) => setTimeout(r, 600));
    S.setRetro('cart'); M.profile(M.PLAIN); M.force(on); M.use(set); S.S.mode = mode; M.play(id); M.play(null);
    // the mixer is made by the first play, with every set's channel open for a moment, so the song
    // itself starts once they have settled: begun at once, it opened on a loud click
    let end = 0, on1 = false, name = M.PIECES[id].name; const step = 0.1, len = ac.length / rate;
    const turn = (t) => { if (!on1 && t >= lead) { on1 = true; M.play(id); } if (on1 && !end) { for (const f of window.__ticks) if (f) f(); const st = M.state;
      // the last round has been laid down (the player writes a quarter second ahead): let it ring
      if (st.id && st.pass >= 1 && st.sec === (st.piece.loop || 0) && st.next >= least + lead) { end = st.next; st.next = 1e9; } } };
    // a whole last round: stop the player exactly where the form begins again
    for (let t = step; t < len; t += step) ac.suspend(t).then(() => { turn(t); ac.go(); });
    const buf = await ac.startRendering(); const from = Math.round((lead - 0.05) * rate), n = Math.min(buf.length - from, Math.ceil((end - lead + tail) * rate)), L = buf.getChannelData(0).subarray(from), R = buf.getChannelData(1).subarray(from), out = new Float32Array(n * 2);
    for (let k = 0; k < n; k++) { out[2 * k] = L[k]; out[2 * k + 1] = R[k]; }
    window.__pcm = new Uint8Array(out.buffer); return { name, end: end && end - lead, bytes: window.__pcm.length };
  }, [id, set, mode, on, LEAST, TAIL, LEAD, RATE]);
  if (!got.end) throw new Error(got.name + ' never came to the end of its form');
  const parts = []; for (let o = 0; o < got.bytes; o += 6e6) parts.push(Buffer.from(await p.evaluate((o) => { const a = window.__pcm.subarray(o, o + 6e6); let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s); }, o), 'base64'));
  await p.close();
  const no = String(i + 1).padStart(2, '0'), title = got.name + (i === TRACKS.length - 1 ? ' (haze)' : ''), base = path.join(OUT, no + ' ' + title), raw = path.join(OUT, no + '.f32');
  fs.writeFileSync(raw, Buffer.concat(parts));
  // one loudness for the whole album, by one plain gain a track: nothing is squeezed
  const inp = ['-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', raw], m = JSON.parse(sh([...inp, '-af', 'loudnorm=I=-17:TP=-1:print_format=json', '-f', 'null', '-']).match(/\{[^{}]*input_i[^{}]*\}/)[0]);
  const gain = Math.min(-17 - m.input_i, -1 - m.input_tp), secs = got.end + TAIL, tags = ['-metadata', 'title=' + title, '-metadata', 'album=Strata', '-metadata', 'artist=Black Lotus Reforged', '-metadata', 'track=' + (i + 1) + '/' + TRACKS.length, '-metadata', 'date=2026'];
  const af = ['-af', `volume=${gain}dB,afade=t=out:st=${secs - 3}:d=3`];
  sh([...inp, ...af, ...tags, '-sample_fmt', 's16', '-c:a', 'flac', base + '.flac']); sh([...inp, ...af, ...tags, '-c:a', 'libmp3lame', '-q:a', '0', base + '.mp3']); fs.unlinkSync(raw);
  console.log(`${no} ${title} | ${set} | ${secs.toFixed(0)} s | was ${m.input_i} LUFS, peak ${m.input_tp} | gain ${gain.toFixed(1)} dB`);
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); const want = process.argv.slice(2).map((n) => n - 1), todo = want.length ? want : TRACKS.map((_, i) => i);
  const b = await chromium.launch(); await Promise.all([0, 1, 2].map(async () => { while (todo.length) await track(b, todo.shift()); })); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
