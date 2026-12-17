#!/usr/bin/env node
// Reads a play log code copied from the game's menu ("Copy my play log", item 524) and prints
// the run as the claude.ai build files it: a header, then one line a year. The code is data
// from a stranger: it is unpacked and printed, and nothing in it is run.
//   node tools/playlog-read.js STRATALOG1.xxxx        (or pipe the code, or the text around it, on stdin)
//   node tools/playlog-read.js --json < comment.txt   (the whole document as JSON, save code included)
const zlib = require('zlib');
const args = process.argv.slice(2), json = args.includes('--json');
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
  if (json) { console.log(JSON.stringify(d)); continue; }
  const str = x => String(x == null ? '' : x).replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '?').slice(0, 2000);
  console.log(`run ${str(d.id)} | v ${str(d.v)} engine ${str(d.engine)} | seed ${str(d.seed)} era ${str(d.era)} gen ${str(d.gen)} seat ${str(d.seat)} | ${str(d.realm)} (${str(d.order)}) | years ${str(d.y0)} to ${str(d.y)}${d.over ? ' | OVER' : ''} | ${str(d.how)} ${str(d.at)}`);
  for (const l of d.lines.slice(0, 400)) console.log(str(l));
  for (const e of (Array.isArray(d.errs) ? d.errs : []).slice(0, 30)) console.log('ERR ' + str(e));
  console.log(`save code: ${d.code ? str(d.code).length + ' characters (use --json to get it)' : 'none'}`);
}
process.exit(bad ? 1 : 0);
