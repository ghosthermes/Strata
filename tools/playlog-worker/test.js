#!/usr/bin/env node
// The receiver against a stand-in for D1: node tools/playlog-worker/test.js
(async () => {
  const { default: worker, clean, kits, tally } = await import('./worker.js');
  const rows = new Map();
  const DB = { prepare: sql => ({ bind: (...a) => ({
    run: async () => {
      if (/^INSERT/.test(sql)) { const old = rows.get(a[0]); rows.set(a[0], { id: a[0], first: old ? old.first : a[1], upd: a[1], v: a[2], seed: a[3], era: a[4], y: a[5], over: a[6], nlines: a[7], kits: a[10] || '', doc: a[8], pid: a[9] }); }
      else if (/WHERE pid/.test(sql)) { for (const [k, r] of rows) if (r.pid === a[0]) rows.delete(k); }
      else rows.delete(a[0]);
    },
    first: async () => rows.get(a[0]) || null,
    all: async () => /SELECT kits/.test(sql) ? { results: [...rows.values()].filter(r => r.kits).map(r => ({ kits: r.kits })) } : ({ results: [...rows.values()].filter(r => r.upd > a[0] && (!a[2] || r.pid === a[2])).slice(0, a[1]).map(({ doc, ...r }) => r) }),
  }),
  // (the two unbound queries of /players, answered from the same rows)
  all: async () => { const by = new Map(); for (const r of rows.values()) if (r.pid) { const p = by.get(r.pid) || { pid: r.pid, runs: 0, d: new Set(), first: r.first, last: r.upd, y: 0 }; p.runs++; p.d.add(r.first.slice(0, 10)); p.y = Math.max(p.y, r.y); by.set(r.pid, p); } return { results: [...by.values()].map(({ d, ...p }) => Object.assign(p, { days: d.size })) }; },
  first: async () => ({ n: [...rows.values()].filter(r => !r.pid).length }),
  }) };
  const env = { DB, READ_KEY: 'k'.repeat(24), LOGS: 'on' };
  const itch = 'https://html-classic.itch.zone', doc = { id: 'abc123xyz', v: '0.151.0', engine: 12, seed: 7, era: 160, y0: 160, y: 162, over: false, lines: ['Y161 sp3 40s | line 1>2'], errs: [], code: 'S1.x', ip: '1.2.3.4' };
  const call = (path, o = {}) => worker.fetch(new Request('https://w.example' + path, o), env);
  const post = (body, origin = itch) => call('/log', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { origin } });
  let fail = 0; const check = (what, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + what); if (!ok) { fail = 1; console.log('     ', got); } };
  let r = await post(doc);
  check('a log from an itch page is kept', r.status === 200 && rows.size === 1 && r.headers.get('access-control-allow-origin') === itch, r.status);
  check('only the known fields are kept', !/1\.2\.3\.4/.test(rows.get('abc123xyz').doc), rows.get('abc123xyz').doc);
  r = await post(Object.assign({}, doc, { y: 170 }));
  check('the same run overwrites its row', rows.size === 1 && rows.get('abc123xyz').y === 170, [...rows.values()]);
  check('another site is refused', (await post(doc, 'https://evil.example')).status === 403 && (await post(doc, 'https://itch.io.evil.example')).status === 403, null);
  check('a malformed log is refused', (await post('{')).status === 400 && (await post({ id: 'x', lines: [] })).status === 400 && (await post(Object.assign({}, doc, { lines: [5] }))).status === 400, null);
  check('an oversized log is refused', (await post(Object.assign({}, doc, { code: 'x'.repeat(230000) }))).status === 413, null);
  check('reading needs the key', (await call('/runs')).status === 401 && (await call('/run/abc123xyz', { headers: { authorization: 'Bearer nope' } })).status === 401, null);
  const auth = { authorization: 'Bearer ' + env.READ_KEY };
  const list = await (await call('/runs?since=2026-01-01', { headers: auth })).json();
  check('the key lists runs without their documents', list.runs.length === 1 && list.runs[0].id === 'abc123xyz' && !('doc' in list.runs[0]), list);
  const one = await (await call('/run/abc123xyz', { headers: auth })).json();
  check('the key reads one run whole', one.y === 170 && one.lines.length === 1 && one.code === 'S1.x', one);
  check('no key set means nobody reads', (await worker.fetch(new Request('https://w.example/runs', { headers: { authorization: 'Bearer ' } }), { DB })).status === 401, null);
  env.LOGS = 'off'; check('closed answers 410', (await post(doc)).status === 410, null); env.LOGS = 'on';
  await call('/run/abc123xyz', { method: 'DELETE', headers: auth });
  check('a run can be removed', rows.size === 0, rows.size);
  // ---- the browser's number (item 595)
  const pid = 'a1b2c3d4e5f60718';
  await post(doc);   // a build from before the number
  await post(Object.assign({}, doc, { id: 'newrun0001', pid }));
  await post(Object.assign({}, doc, { id: 'newrun0002', pid }));
  check('a log with no number is still kept, beside those with one', rows.size === 3 && rows.get('abc123xyz').pid === '' && rows.get('newrun0001').pid === pid, [...rows.values()].map(r => r.pid));
  await post(Object.assign({}, doc, { id: 'newrun0003', pid: 'Raven <raven@example.com>' }));
  check('a number that is not sixteen hex digits is dropped, the log kept', rows.get('newrun0003').pid === '' && !/raven/.test(rows.get('newrun0003').doc), rows.get('newrun0003'));
  check('players need the key', (await call('/players')).status === 401 && (await call('/player/' + pid, { method: 'DELETE' })).status === 401, null);
  const pl = await (await call('/players', { headers: auth })).json();
  check('players are counted by number, the unnumbered apart', pl.players.length === 1 && pl.players[0].runs === 2 && pl.unnumbered_runs === 2, pl);
  const mine = await (await call('/runs?pid=' + pid, { headers: auth })).json();
  check('runs can be listed for one number', mine.runs.length === 2 && mine.runs.every(r => r.pid === pid), mine);
  await call('/player/' + pid, { method: 'DELETE', headers: auth });
  check('every run under a number can be removed', rows.size === 2 && [...rows.values()].every(r => r.pid === ''), [...rows.keys()]);
  // ---- the sets of instruments (item 808)
  rows.clear();
  check('seconds by set are kept in bounds', JSON.stringify(kits({ band: [120.4, 500], haze: [30, 0], 'Bad Name': [9, 9], cart: 'x', tape: [0, 0] })) === '{"band":[120,120],"haze":[30,0]}' && kits([1]) === '' && kits({}) === '', kits({ band: [120.4, 500] }));
  for (let i = 0; i < 9; i++) await post(Object.assign({}, doc, { id: 'kitrun000' + i, kits: { band: [600, 600], haze: [300, 0] } }));
  await post(doc);   // (a log with no seconds is no part of the count)
  let sets = await (await call('/sets')).json();
  check('the sums need no key, and say nothing under ten games', sets.runs === 9 && sets.need === 10 && Object.keys(sets.sets).length === 0, sets);
  await post(Object.assign({}, doc, { id: 'kitrun0009', kits: { band: [100000, 0], cart: [100000, 0] } }));
  const got = await call('/sets'); sets = await got.json();
  check('from ten games on, the sums by set', sets.runs === 10 && sets.sets.band.secs === 9 * 600 + 7200 && sets.sets.band.chosen === 5400 && sets.sets.band.runs === 10 && sets.sets.haze.secs === 2700 && sets.sets.cart.secs === 7200, sets);
  check('any page may read them, and they may be kept ten minutes', got.headers.get('access-control-allow-origin') === '*' && /max-age=600/.test(got.headers.get('cache-control')), [...got.headers]);
  check('nothing but sums is given out', !/kitrun|S1\.x|line 1/.test(JSON.stringify(sets)), sets);
  await call('/run/kitrun0009', { method: 'DELETE', headers: auth });
  check('a removed game leaves the sums', (await (await call('/sets')).json()).runs === 9, null);
  check('the sums cannot be written', (await call('/sets', { method: 'POST', body: '{}' })).status === 405, null);
  check('tally passes over a row that will not read', tally([{ kits: '{' }, { kits: '' }]).runs === 0, null);
  check('clean drops a bad id', clean({ id: 'A B', lines: [] }) === null, null);
  process.exit(fail);
})();
