// Page test, item 723: an older build beside this one, sharing the device's saves.
// Run after `cargo run --release --bin strata -- game`:  node tools/page/older.js
// The built page is copied to a folder as index.html and as legacy/0.155.html, as the itch.io
// upload carries the last build before a change of rules. Checks: a kept game this build cannot
// replay as it was is set aside before anything else, and the card's first choice opens the
// older build; playing on here writes this build's game and leaves the one set aside alone; the
// title menu offers the older game; the older build opens it, says which version it is, keeps
// its running game under its own name and never writes this build's; and it has a way back.
const path = require('path'), fs = require('fs'), os = require('os');
const { chromium } = require('playwright');
const built = path.resolve(__dirname, '../../out/game/strata.html');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'strata-older-'));
fs.mkdirSync(path.join(dir, 'legacy')); fs.copyFileSync(built, path.join(dir, 'index.html')); fs.copyFileSync(built, path.join(dir, 'legacy', '0.155.html'));
const MAIN = 'file://' + path.join(dir, 'index.html') + '?turbo&older=legacy/0.155.html:0.155';
const dec = c => JSON.parse(Buffer.from(c.replace(/^STRATA\./, ''), 'base64url').toString('utf8'));
const enc = o => 'STRATA.' + Buffer.from(JSON.stringify(o), 'utf8').toString('base64url');
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }), p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const store = k => p.evaluate(k => localStorage.getItem(k), k);
  const loaded = () => p.waitForFunction(() => document.getElementById('loading').hidden && !document.getElementById('card').classList.contains('title'), null, { timeout: 240000 }).then(() => p.waitForTimeout(300));
  const monthOn = async key => { const was = await store(key); await p.click('#play'); await p.waitForFunction(([k, w]) => localStorage.getItem(k) !== w, [key, was], { timeout: 120000 }); await p.click('#play'); await p.waitForTimeout(300); };
  // a game kept by an earlier build, which this one replays as another game
  await p.goto(MAIN); await p.waitForSelector('#begin', { timeout: 120000 });
  await p.click('#begin'); await p.waitForTimeout(300); await monthOn('strata-save');
  const kept = enc(Object.assign(dec(await store('strata-save')), { k: '00000000', v: '0.155.0' }));
  await p.evaluate(c => { localStorage.setItem('strata-save', c); localStorage.setItem('strata-save-meta', JSON.stringify({ realm: 'Kept Realm', mode: 1, y: 81, mo: 1, d: 1, at: Date.now(), v: '0.155.0' })); }, kept);
  await p.goto('about:blank'); await p.goto(MAIN); await p.waitForSelector('#continue', { timeout: 120000 });
  check('nothing is set aside before the game is tried', (await store('strata-save-old')) === null, 0);
  await p.click('#continue'); await loaded();
  const ids = await p.$$eval('#card .drift .decs button', xs => xs.map(x => x.id));
  check('the card\'s first choice opens the older build', ids.join() === 'drift-old,drift-on,drift-new,drift-copy', ids);
  check('the kept game is set aside as it was', (await store('strata-save-old')) === kept && /Kept Realm/.test(await store('strata-save-old-meta')), 0);
  await p.click('#drift-on'); await monthOn('strata-save');
  check('playing on here leaves the game set aside alone', (await store('strata-save-old')) === kept && (await store('strata-save')) !== kept, 0);
  // the title menu offers it, and the older build opens it
  await p.goto('about:blank'); await p.goto(MAIN); await p.waitForSelector('#oldgame', { timeout: 120000 });
  const mine = await store('strata-save');   // (read here: a game left running is kept as its page goes, item 990)
  check('the title menu offers the older game by its realm', /Kept Realm/.test(await p.$eval('#oldgame', x => x.textContent)) && /0\.155/.test(await p.$eval('#oldgame', x => x.textContent)), 0);
  await p.click('#oldgame'); await p.waitForSelector('#tonew', { timeout: 120000 });
  check('it opens the second file of the same folder', /\/legacy\/0\.155\.html$/.test(new URL(p.url()).pathname), p.url());
  check('the older build offers its own game to continue', /Kept Realm/.test(await p.$eval('#continue', x => x.textContent)), 0);
  await p.click('#continue'); await loaded();
  if (await p.$('#drift-on')) await p.click('#drift-on');   // (the two files are one build here, so the stand-in save is carded again)
  check('the older build does not offer an older build', !(await p.$('#drift-old')), 0);
  await monthOn('strata-save-old');
  check('the older build keeps its running game under its own name', (await store('strata-save-old')) !== kept, 0);
  check('and never writes this build\'s game', (await store('strata-save')) === mine, 0);
  // and the way back
  await p.click('#menubtn'); await p.click('#m-main'); await p.waitForSelector('#tonew'); await p.click('#tonew'); await p.waitForSelector('#continue', { timeout: 120000 });
  check('Back to the current version returns to the first file', /\/index\.html$/.test(new URL(p.url()).pathname), p.url());
  // an older build opened with no game of its own reads the current build's kept game
  await p.evaluate(() => { localStorage.removeItem('strata-save-old'); localStorage.removeItem('strata-save-old-meta'); });
  await p.goto('file://' + path.join(dir, 'legacy', '0.155.html') + '?turbo'); await p.waitForSelector('#tonew', { timeout: 120000 });
  check('with none of its own, the older build offers the current build\'s kept game', !!(await p.$('#continue')), 0);
  // a first visit to the plain page is as it was: no older build, no title menu
  const c2 = await b.newContext({ viewport: { width: 1280, height: 720 } }), q = await c2.newPage();
  await q.goto('file://' + built + '?turbo'); await q.waitForSelector('#begin', { timeout: 120000 });
  check('a first visit with no older build is as it was', !(await q.$('#oldgame')) && !(await q.$('#tonew')), 0);
  // served over http, a second file that is not there leaves the player on the title menu
  const http = require('http'), d2 = fs.mkdtempSync(path.join(os.tmpdir(), 'strata-older-')); fs.copyFileSync(built, path.join(d2, 'index.html'));
  const srv = http.createServer((rq, rs) => { const f = path.join(d2, decodeURIComponent(rq.url.split('?')[0])); if (fs.existsSync(f) && fs.statSync(f).isFile()) { rs.writeHead(200, { 'content-type': 'text/html' }); rs.end(rq.method === 'HEAD' ? '' : fs.readFileSync(f)); } else { rs.writeHead(404); rs.end(); } });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const at = 'http://127.0.0.1:' + srv.address().port + '/index.html?turbo&older=legacy/0.155.html:0.155';
  const c3 = await b.newContext({ viewport: { width: 1280, height: 720 } }), r = await c3.newPage(); r.on('pageerror', e => errs.push(e.message));
  await r.goto(at); await r.waitForSelector('#begin', { timeout: 120000 });
  await r.evaluate(c => { localStorage.setItem('strata-save', c); localStorage.setItem('strata-save-old', c); localStorage.setItem('strata-save-old-meta', JSON.stringify({ realm: 'Kept Realm', mode: 1, y: 81, at: Date.now(), v: '0.155.0' })); }, kept);
  await r.goto('about:blank'); await r.goto(at); await r.waitForSelector('#oldgame', { timeout: 120000 });
  await r.click('#oldgame'); await r.waitForFunction(() => document.getElementById('oldgame').disabled, null, { timeout: 20000 }).catch(() => 0);
  check('a second file that is not there leaves the player on the title menu, told so', /\/index\.html$/.test(new URL(r.url()).pathname) && /could not be opened/.test(await r.$eval('#oldgame', x => x.textContent)) && !!(await r.$('#continue')), r.url());
  await r.click('#continue'); await r.waitForSelector('#drift-old', { timeout: 240000 }); await r.click('#drift-old'); await r.waitForFunction(() => document.getElementById('drift-old').disabled, null, { timeout: 20000 }).catch(() => 0);
  check('and on the card, with the other choices', /\/index\.html$/.test(new URL(r.url()).pathname) && !!(await r.$('#drift-on:not([disabled])')) && !!(await r.$('#drift-new')) && !!(await r.$('#drift-copy')), r.url());
  fs.mkdirSync(path.join(d2, 'legacy')); fs.copyFileSync(built, path.join(d2, 'legacy', '0.155.html'));
  await r.goto('about:blank'); await r.goto(at); await r.waitForSelector('#oldgame', { timeout: 120000 }); await r.click('#oldgame'); await r.waitForSelector('#tonew', { timeout: 120000 });
  check('once the file is there, the same button opens it', /\/legacy\/0\.155\.html$/.test(new URL(r.url()).pathname), r.url());
  srv.close(); fs.rmSync(d2, { recursive: true, force: true });
  check('no page errors', errs.length === 0, errs);
  await b.close(); fs.rmSync(dir, { recursive: true, force: true });
  console.log(failed ? failed + ' FAILED' : 'older: all pass');
  process.exit(failed ? 1 : 0);
})();
