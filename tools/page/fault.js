// Page test, item 222: when the engine faults the page says so, holds the clock and refuses
// further calls, instead of looking alive and doing nothing. Run after
// `cargo run --release --bin strata -- game`:
//   node tools/page/fault.js
const path=require('path');const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();let bad=0;const ok=(g,w)=>{console.log((g?'ok   ':'FAIL ')+w);if(!g)bad++};
const p=await b.newPage({viewport:{width:1280,height:720}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+path.resolve(__dirname,'../../out/game/strata.html'));await p.waitForSelector('#begin');await p.click('#begin');await p.waitForTimeout(500);
const why=await p.evaluate(()=>window.__strata.fault());
ok(typeof why==='string'&&why.length>0,'the fault is caught: '+why);
ok(await p.$eval('#card',c=>!c.hidden&&/The engine stopped/.test(c.textContent)),'the card says the engine stopped');
const again=await p.evaluate(()=>{try{window.__strata.state();return 'ran'}catch(e){return String(e.message)}});
ok(/engine stopped/.test(again),'later calls refuse: '+again);
await b.close();process.exit(bad?1:0)})();
