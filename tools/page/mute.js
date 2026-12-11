// Page test, item 437: the sound is one press away (a Sound button in the top bar and the M key),
// the Sound card's box and the button agree, and a player who asks for reduced motion starts at
// a lower volume with no hover ticks. Run after `cargo run --release --bin strata -- game`:
//   node tools/page/mute.js
const path=require('path');const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();let bad=0;const ok=(g,w)=>{console.log((g?'ok   ':'FAIL ')+w);if(!g)bad++};
for(const rm of ['no-preference','reduce']){const ctx=await b.newContext({viewport:{width:1280,height:720},reducedMotion:rm});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+path.resolve(__dirname, '../../out/game/strata.html'));await p.waitForSelector('#begin');await p.click('#begin');await p.waitForTimeout(300);
ok(await p.$('#mutebtn')!==null,rm+': a Sound button in the top bar');
ok(await p.$eval('#mutebtn',b=>b.getAttribute('aria-pressed'))==='true',rm+': sound starts on');
await p.click('#mutebtn');ok(await p.$eval('#mutebtn',b=>b.getAttribute('aria-pressed'))==='false',rm+': one press turns it off');
await p.keyboard.press('m');ok(await p.$eval('#mutebtn',b=>b.getAttribute('aria-pressed'))==='true',rm+': M turns it back on');
const s=JSON.parse(await p.evaluate(()=>localStorage.getItem('strata-sound')));ok(rm==='reduce'?(s.vol===0.4&&s.hover===false):(s.vol===0.75&&s.hover===true),rm+': defaults '+JSON.stringify([s.vol,s.hover]));
await p.click('#menubtn');await p.waitForTimeout(200);const ms=await p.$('#m-sound');if(ms){await ms.click();await p.waitForTimeout(200);await p.click('#snd-on');ok(await p.$eval('#mutebtn',b=>b.getAttribute('aria-pressed'))==='false',rm+': the card\'s box moves the button too');}
ok(!errs.length,rm+': no errors '+errs.join(';'));await ctx.close()}
await b.close();process.exit(bad?1:0)})();
