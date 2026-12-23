// Test, item 724: every figure on the balance sheet has the value older saves are replayed on.
// Run:  node tools/page/sheets.js   (no build needed)
// A save is replayed on the figures it was played on (720). A save from before a figure joined
// the sheet has no value for it, so the page must know what the rules held fixed until then:
// the first sheet (SHEET_154) or JOINED in crates/cli/assets/page/01-core.js. This fails when
// crates/sim/data/balance.txt names a figure that neither holds, and says what to add.
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '../..');
const sheet = fs.readFileSync(path.join(root, 'crates/sim/data/balance.txt'), 'utf8').split('\n').map(l => l.replace(/#.*/, '').trim()).filter(l => l.includes('=')).map(l => l.split('=')[0].trim());
const core = fs.readFileSync(path.join(root, 'crates/cli/assets/page/01-core.js'), 'utf8');
const keys = name => { const m = new RegExp('const ' + name + ' = \\{([^}]*)\\}').exec(core); return m ? m[1].split(',').map(x => x.split(':')[0].trim()).filter(Boolean) : null; };
const first = keys('SHEET_154'), joined = keys('JOINED');
let failed = 0;
const check = (name, ok, got) => { console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : ': ' + JSON.stringify(got))); if (!ok) failed++; };
check('the page holds the first sheet and the figures that joined it', !!first && !!joined && first.length >= 19, { first: first && first.length, joined: joined && joined.length });
const missing = sheet.filter(n => !(first || []).includes(n) && !(joined || []).includes(n));
check('every figure on the sheet has the value older saves replay on', sheet.length >= 19 && missing.length === 0, missing);
if (missing.length) console.log('     Add each to JOINED in crates/cli/assets/page/01-core.js at the number the rules held fixed before it joined the sheet, so saves made before then replay as they were.');
const both = (joined || []).filter(n => (first || []).includes(n));
check('no figure is in both', both.length === 0, both);
console.log(failed ? failed + ' FAILED' : 'sheets: all pass');
process.exit(failed ? 1 : 0);
