// The play log on itch.io (item 533): on unless turned off, a card before the first game, and
// nothing sent before it is answered. The built page is served here under an itch.io address
// and the receiver is stood in for, so no request leaves this machine.
//   node tools/page/itchlog.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const FILE = path.resolve(__dirname, '../../out/game/strata.html');
const ITCH = 'https://html-classic.itch.zone/html/1/index.html?turbo#world=6963&era=160';
let fail = 0;
const check = (what, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) { fail = 1; if (got !== null) console.log('     ', JSON.stringify(got).slice(0, 400)); } };
(async () => {
  const html = fs.readFileSync(FILE, 'utf8');
  const b = await chromium.launch();
  const open = async () => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }), sent = [], other = [], errs = [], sums = [];
    await ctx.route('**/*', route => {
      const q = route.request(), u = q.url();
      if (u.startsWith('https://html-classic.itch.zone/')) return route.fulfill({ contentType: 'text/html', body: html });
      if (u === 'https://strata-playlog.blr-guardbot.workers.dev/log') { sent.push({ method: q.method(), body: q.postData(), headers: q.headers() }); return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': 'https://html-classic.itch.zone' }, body: '{"ok":true}' }); }
      if (u === 'https://strata-playlog.blr-guardbot.workers.dev/sets') { sums.push({ method: q.method(), headers: q.headers() }); return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ runs: 12, sets: { tape: { secs: 5000, chosen: 100, runs: 9 }, haze: { secs: 900, chosen: 0, runs: 4 } } }) }); }
      other.push(u); return route.abort();
    });
    // A page that is going away (a reload, the context closing) flushes its log with a keepalive
    // POST, and the browser carries that one out after the page's own network hooks are gone: the
    // route above never sees it and it reached the live receiver, one run a test run (eight
    // one-second runs on world 6963 by 23 Dec). So a hidden page's send stops here, in the page.
    await ctx.addInitScript(() => {
      const real = window.fetch;
      window.fetch = function (u, o) { if (String(u).includes('strata-playlog') && document.visibilityState === 'hidden') return Promise.resolve(new Response('{}', { status: 200 })); return real.apply(this, arguments); };
    });
    const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(ITCH); await p.waitForSelector('#begin', { timeout: 60000 });
    return { ctx, p, sent, other, errs, sums };
  };
  const play = async p => { for (let i = 0; i < 3; i++) { await p.keyboard.press('Space'); await p.waitForTimeout(400); } };
  // ---- the card, and a player who leaves the logs on
  let s = await open();
  check('on itch the play log box starts ticked', await s.p.$eval('#plogon', x => x.checked), null);
  const note = await s.p.$eval('#card details.setup', x => x.textContent);
  check('the start card says logs go while the box is ticked', /while this box is ticked/.test(note) && !/sends nothing to anyone/.test(note), note.slice(-200));
  await s.p.click('#begin'); await s.p.waitForSelector('#plog-yes', { timeout: 5000 });
  check('the card comes before the first game, and nothing has been sent', s.sent.length === 0, s.sent.length);
  const card = await s.p.$eval('#card .consent', x => x.textContent);
  check('the card says logs are on, what is sent and where', /Play logs are on/.test(card) && /Nothing has been sent yet/.test(card) && /save code/.test(card) && /Cloudflare/.test(card) && /No name, no email/.test(card) && /random number kept in this browser/.test(card) && /name of your graphics card/.test(card) && /Turn logs off and it is deleted/.test(card) && !/seen this card before/.test(card), card.slice(0, 300));
  const both = await s.p.$$eval('#card .consent .row button', xs => xs.map(x => [x.getBoundingClientRect().width | 0, x.getAttribute('aria-pressed')]));
  check('its two buttons weigh the same', both.length === 2 && Math.abs(both[0][0] - both[1][0]) <= 2 && both[0][1] === both[1][1], both);
  if (process.env.SHOT) await s.p.screenshot({ path: process.env.SHOT });
  await s.p.click('#plog-yes'); await s.p.waitForTimeout(400);
  check('left on, the log is sent', s.sent.length === 1 && s.sent[0].method === 'POST', s.sent.length);
  const doc = JSON.parse(s.sent[0].body), keys = Object.keys(doc).sort().join(',');
  check('the log holds the run and a random number for the browser (' + keys + ')', keys === 'at,code,engine,era,errs,gen,how,id,kits,lines,order,over,pid,realm,seat,seed,upd,v,y,y0' && /^[a-f0-9]{16}$/.test(doc.pid), keys);
  const h = s.sent[0].headers;
  check('it goes with no cookie and no referrer, as a plain POST', !h.cookie && !h.referer && /^text\/plain/.test(h['content-type'] || ''), h);
  const { clean } = await import('../playlog-worker/worker.js');
  check('the receiver takes it as sent', !!clean(doc) && Object.keys(doc).every(k => JSON.stringify(clean(doc)[k]) === JSON.stringify(doc[k])), clean(doc));
  // (item 808) the sums by set of instruments: read once, after the yes, and kept a day
  const rank = await s.p.evaluate(() => ({ kept: JSON.parse(localStorage.getItem('strata-kit-rank') || 'null'), order: __strata.kitRank().order.slice(0, 2) }));
  check('after the yes, the sums by set are read once, with no cookie and no referrer', s.sums.length === 1 && s.sums[0].method === 'GET' && !s.sums[0].headers.cookie && !s.sums[0].headers.referer, s.sums);
  check('and they order the sets (' + rank.order.join() + ')', rank.order.join() === 'tape,haze' && rank.kept && Object.keys(rank.kept.sets).length === 2, rank);
  check('the card says a log holds how long each set played', /How long each set of instruments played/.test(card), null);
  check('the receiver keeps the seconds by set', JSON.stringify(clean(Object.assign({}, doc, { kits: { band: [61, 0] } })).kits) === '{"band":[61,0]}', null);
  await play(s.p);
  check('at most one log a minute', s.sent.length === 1, s.sent.length);
  const kept = await s.p.evaluate(() => JSON.parse(localStorage.getItem('strata-game')));
  const pid = await s.p.evaluate(() => localStorage.getItem('strata-pid'));
  check('the answer and the number are kept on the device, the number outside the save', kept.plogPick === true && kept.plog === true && kept.plogV === 3 && pid === doc.pid && !JSON.stringify(kept).includes(pid) && !doc.code.includes(pid), [kept, pid]);
  // the menu's switch stops it
  await s.p.click('#menubtn'); await s.p.waitForSelector('#m-plog');
  check('the menu holds the switch, ticked', await s.p.$eval('#m-plog', x => x.checked), null);
  await s.p.click('#m-plog'); await s.p.click('#m-resume');
  const n = s.sent.length;
  await s.p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await play(s.p);
  check('switched off in the menu, nothing more is sent', s.sent.length === n, [n, s.sent.length]);
  check('and the number is deleted from the device', (await s.p.evaluate(() => localStorage.getItem('strata-pid'))) === null, null);
  check('nothing else is asked of the network', s.other.length === 0, s.other);
  check('no page errors', s.errs.length === 0, s.errs);
  await s.ctx.close();
  // ---- a player who turns them off on the card
  s = await open();
  await s.p.click('#begin'); await s.p.waitForSelector('#plog-no'); await s.p.click('#plog-no'); await play(s.p);
  await s.p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await s.p.waitForTimeout(300);
  check('turned off on the card, nothing is ever sent, no sums are read and no number is made', s.sent.length === 0 && s.sums.length === 0 && (await s.p.evaluate(() => localStorage.getItem('strata-pid'))) === null, s.sent.length);
  await s.p.reload(); await s.p.waitForSelector('#begin');
  check('and the box stays unticked', !(await s.p.$eval('#plogon', x => x.checked)), null);
  await s.p.click('#begin'); await s.p.waitForTimeout(500);
  check('the card is shown once', !(await s.p.$('#plog-yes')), null);
  check('no page errors after a no', s.errs.length === 0, s.errs);
  await s.ctx.close();
  // ---- a player who said yes to the older card (0.151 to 0.154), which promised no number
  s = await open();
  await s.p.evaluate(() => { localStorage.setItem('strata-game', JSON.stringify({ plog: true, plogPick: true })); localStorage.removeItem('strata-pid'); });
  await s.p.reload(); await s.p.waitForSelector('#begin');
  await s.p.click('#begin'); await s.p.waitForSelector('#plog-yes', { timeout: 5000 });
  const again = await s.p.$eval('#card .consent', x => x.textContent);
  check('an older yes is asked once more, and told what changed', /seen this card before/.test(again) && /random number/.test(again), again.slice(0, 200));
  check('before that answer nothing is sent or read and no number is made', s.sent.length === 0 && s.sums.length === 0 && (await s.p.evaluate(() => localStorage.getItem('strata-pid'))) === null, s.sent.length);
  await s.p.click('#plog-yes'); await s.p.waitForTimeout(400);
  check('after it, the log goes with a number', s.sent.length === 1 && /^[a-f0-9]{16}$/.test(JSON.parse(s.sent[0].body).pid), s.sent.length);
  const first = JSON.parse(s.sent[0].body).pid;
  await s.p.reload(); await s.p.waitForSelector('#begin'); await s.p.click('#begin'); await s.p.waitForTimeout(600);
  const second = s.sent.length > 1 ? JSON.parse(s.sent[s.sent.length - 1].body) : {};
  check('a second visit carries the same number and a new run', !(await s.p.$('#plog-yes')) && second.pid === first && second.id !== JSON.parse(s.sent[0].body).id, [first, second.pid]);
  await s.ctx.close();
  // ---- how the game ran (item 861): a yes from before the card named timings
  const lines = async p => { const code = await p.evaluate(() => window.__strata.plogCode()); const [kind, body] = code.split('.'); const raw = Buffer.from(body.replace(/-/g, '+').replace(/_/g, '/'), 'base64'); return JSON.parse((kind === 'STRATALOG1' ? require('zlib').inflateRawSync(raw) : raw).toString('utf8')).lines; };
  s = await open();
  await s.p.evaluate(() => { localStorage.setItem('strata-game', JSON.stringify({ plog: true, plogPick: true, plogV: 2 })); localStorage.setItem('strata-pid', 'a1b2c3d4e5f60718'); });
  await s.p.reload(); await s.p.waitForSelector('#begin');
  await s.p.click('#begin'); await s.p.waitForSelector('#plog-yes', { timeout: 5000 });
  const again3 = await s.p.$eval('#card .consent', x => x.textContent);
  check('a yes from before timings is asked once more, and told what changed', /Two things have changed/.test(again3) && /how long each set of instruments played, and/.test(again3) && /graphics card/.test(again3) && /as you agreed before/.test(again3) && !/Nothing has been sent yet/.test(again3), again3.slice(0, 260));
  // left unanswered: the game goes on, and nothing is timed
  await s.p.evaluate(() => { document.getElementById('card').hidden = true; }); await s.p.keyboard.press('Space'); await s.p.waitForTimeout(4500);
  const idle = await s.p.evaluate(() => window.__strata.plogPerf());
  check('left unanswered, nothing is timed', idle.n === 0 && !idle.on && idle.lines === 0, idle);
  // (item 1124) and the seconds by set stay on the device: the older card did not name them
  const kitSent = async () => { await s.p.evaluate(() => { window.__strata.plogKits({ band: [61, 0] }); }); await s.p.waitForTimeout(400); return JSON.parse(s.sent[s.sent.length - 1].body).kits; };
  const held = await kitSent();
  check('left unanswered, the seconds by set are not sent', JSON.stringify(held) === '{}', held);
  await s.p.evaluate(() => window.__strata.plogSet(true));
  const told = await kitSent();
  check('after a yes to the new card they are', JSON.stringify(told) === '{"band":[61,0]}', told);
  await s.p.keyboard.press('Space');
  await s.ctx.close();
  // answered yes: frames are counted while the clock runs, and a line joins the log after half a minute
  s = await open();
  await s.p.click('#begin'); await s.p.waitForSelector('#plog-yes'); await s.p.click('#plog-yes'); await s.p.waitForTimeout(300);
  check('with the clock stopped nothing is timed', (await s.p.evaluate(() => window.__strata.plogPerf())).n === 0, null);
  await s.p.keyboard.press('Space'); await s.p.waitForTimeout(36000);
  const pf = await s.p.evaluate(() => window.__strata.plogPerf()), got = (await lines(s.p)).filter(l => /^PERF /.test(l));
  check('after half a minute of play one line says how it ran (' + (got[0] || '') + ')', pf.lines === 1 && got.length === 1 && /^PERF Y\d+ \d+s sp\d \S+ \d+x\d+@[\d.]+( map \d+x\d+)? \| \d+ fps mid \d+ p95 \d+ worst \d+ slow [\d.]+\/s \| .+/.test(got[0]) && got[0].length < 300, [pf, got]);
  const { clean: clean2 } = await import('../playlog-worker/worker.js');
  check('the receiver as deployed takes that line', !!clean2({ id: 'abc123xyz', lines: got }) && clean2({ id: 'abc123xyz', lines: got }).lines[0] === got[0], null);
  await s.p.keyboard.press('Space'); await s.p.waitForTimeout(2500);
  check('paused, the counting sleeps', !(await s.p.evaluate(() => window.__strata.plogPerf())).on, null);
  check('no page errors with timings', s.errs.length === 0, s.errs);
  await s.ctx.close();
  // an older no is left alone
  s = await open();
  await s.p.evaluate(() => localStorage.setItem('strata-game', JSON.stringify({ plog: false, plogPick: true })));
  await s.p.reload(); await s.p.waitForSelector('#begin'); await s.p.click('#begin'); await s.p.waitForTimeout(500); await play(s.p);
  check('an older no is not asked again, and nothing is sent or read', !(await s.p.$('#plog-yes')) && s.sent.length === 0 && s.sums.length === 0, s.sent.length);
  await s.ctx.close();
  // ---- the downloaded file
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } }), out = [];
  const f = await ctx.newPage(); f.on('request', q => { if (!/^(file|blob):/.test(q.url())) out.push(q.url()); });   // (blob: the page's own worker, item 865; nothing leaves the device)
  await f.goto('file://' + FILE + '?turbo#world=6963&era=160'); await f.waitForSelector('#begin', { timeout: 60000 });
  const none = await f.$eval('#card details.setup', x => x.textContent);
  check('the downloaded file says it sends nothing and has no switch', /sends nothing/.test(none) && !(await f.$('#plogon')), none.slice(-160));
  await f.click('#begin'); await f.waitForTimeout(500); await play(f);
  check('and it shows no card and sends nothing', !(await f.$('#plog-yes')) && out.length === 0, out);
  await b.close();
  console.log(fail ? 'itchlog: FAILED' : 'itchlog: all pass');
  process.exit(fail);
})();
