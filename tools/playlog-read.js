#!/usr/bin/env node
// Reads a play log code copied from the game's menu ("Copy my play log", item 524) and prints
// the run as the claude.ai build files it: a header, then one line a year. The code is data
// from a stranger: it is unpacked and printed, and nothing in it is run.
//   node tools/playlog-read.js STRATALOG1.xxxx        (or pipe the code, or the text around it, on stdin)
//   node tools/playlog-read.js --json < comment.txt   (the whole document as JSON, save code included)
// The logs sent by the copy played on itch.io (item 533) are read from the receiver. Either way a
// log is data from a stranger: printed, never run.
//   STRATA_LOG_KEY=<read key> node tools/playlog-read.js --remote [--since 2026-12-18] [--limit 50]
//   STRATA_LOG_KEY=<read key> node tools/playlog-read.js --remote <run id> [--json]
//   STRATA_LOG_KEY=<read key> node tools/playlog-read.js --remote --players   (who came back: item 595)
const zlib = require('zlib');
const args = process.argv.slice(2), json = args.includes('--json');
const str = x => String(x == null ? '' : x).replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '?').slice(0, 2000);
function print(d) {
  if (json) { console.log(JSON.stringify(d)); return; }
  console.log(`run ${str(d.id)} | v ${str(d.v)} engine ${str(d.engine)} | seed ${str(d.seed)} era ${str(d.era)} gen ${str(d.gen)} seat ${str(d.seat)} | ${str(d.realm)} (${str(d.order)}) | years ${str(d.y0)} to ${str(d.y)}${d.over ? ' | OVER' : ''} | ${str(d.how)} ${str(d.at)}`);
  for (const l of d.lines.slice(0, 400)) console.log(str(l));
  for (const e of (Array.isArray(d.errs) ? d.errs : []).slice(0, 30)) console.log('ERR ' + str(e));
  console.log(`save code: ${d.code ? str(d.code).length + ' characters (use --json to get it)' : 'none'}`);
}
// ---- the logs the itch.io build sends (item 533), read from the receiver with the read key
if (args.includes('--remote')) {
  const base = (process.env.STRATA_LOG_URL || 'https://strata-playlog.blr-guardbot.workers.dev').replace(/\/+$/, ''), key = process.env.STRATA_LOG_KEY;
  if (!key) { console.error('Set STRATA_LOG_KEY to the receiver\'s read key.'); process.exit(1); }
  const val = f => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : ''; };
  const get = async path => { const r = await fetch(base + path, { headers: { authorization: 'Bearer ' + key } }); if (!r.ok) throw new Error(path + ' answered ' + r.status); return r.json(); };
  (async () => {
    if (args.includes('--players')) {
      const d = await get('/players');
      if (json) { console.log(JSON.stringify(d)); return; }
      for (const p of d.players) console.log(`${str(p.pid)} | ${str(p.runs)} games on ${str(p.days)} days | furthest year ${str(p.y)} | first ${str(p.first)} last ${str(p.last)}`);
      const back = d.players.filter(p => p.days > 1).length;
      console.log(`${d.players.length} browsers, ${back} came back on another day. ${str(d.unnumbered_runs)} games carry no number (builds before 0.155, or sent before the receiver stored it).`);
      return;
    }
    const id = val('--remote');
    if (id && /^[a-z0-9]{6,24}$/.test(id)) { const d = await get('/run/' + id); if (!Array.isArray(d.lines)) throw new Error('not a play log'); print(d); return; }
    const { runs } = await get('/runs?limit=' + (+val('--limit') || 50) + '&since=' + encodeURIComponent(val('--since')));
    if (json) { console.log(JSON.stringify(runs)); return; }
    for (const r of runs) console.log(`${str(r.id)} | ${r.pid ? 'browser ' + str(r.pid) : 'no number'} | v ${str(r.v)} | seed ${str(r.seed)} era ${str(r.era)} | year ${str(r.y)}${r.over ? ' OVER' : ''} | ${str(r.nlines)} lines | first ${str(r.first)} last ${str(r.upd)}`);
    console.log(runs.length + ' runs. Read one with: node tools/playlog-read.js --remote <id>');
  })().catch(e => { console.error(e.message); process.exit(1); });
  return;
}
const given = args.filter(a => a !== '--json').join(' ');
const text = given || require('fs').readFileSync(0, 'utf8');
const found = text.match(/STRATALOG([01])\.([A-Za-z0-9_-]+)/g);
if (!found) { console.error('No STRATALOG code found in the input.'); process.exit(1); }
let bad = 0;
for (const code of found) {
  const [, kind, body] = code.match(/STRATALOG([01])\.([A-Za-z0-9_-]+)/);
  let d;
  try {
    const bytes = Buffer.from(body.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    // (a cap on what a code may unpack to: a real log is tens of kilobytes)
    const raw = kind === '1' ? zlib.inflateRawSync(bytes, { maxOutputLength: 8 << 20 }) : bytes;
    d = JSON.parse(raw.toString('utf8'));
    if (!d || typeof d !== 'object' || !Array.isArray(d.lines)) throw new Error('not a play log');
  } catch (e) { console.error('A code could not be read (' + e.message + '). It may have been cut short when pasted.'); bad++; continue; }
  print(d);
}
process.exit(bad ? 1 : 0);
