// Page test, item 428: the View window's other projections steer the play map. A region under
// the pointer is named, a tap on it takes the play map there and opens it, and the ring then
// stands where the play map looks. Run after `cargo run --release --bin strata -- game`:
//   node tools/page/view.js
const path=require('path');const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();let bad=0;const ok=(g,w)=>{console.log((g?'ok   ':'FAIL ')+w);if(!g)bad++};
const p=await b.newPage({viewport:{width:1280,height:720}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+path.resolve(__dirname,'../../out/game/strata.html')+'?bench');await p.waitForSelector('#begin',{timeout:60000});await p.click('#begin');await p.waitForTimeout(500);
for(let i=0;i<4&&!(await p.$eval('#card',c=>c.hidden));i++){const go=await p.$('#card #goon');if(go)await go.click().catch(()=>{});else await p.keyboard.press('Escape');await p.waitForTimeout(200)}
const open=async()=>{await p.click('#brand');await p.waitForTimeout(300);await p.click('#m-view');await p.waitForTimeout(800)};
for(const mode of ['plain','mercator','globe']){
  await open();await p.click('[data-proj='+mode+']');await p.waitForTimeout(600);
  const cv=await p.$('#vw-globe');ok(!!cv,mode+': the viewer is drawn');if(!cv)continue;
  const [w,h]=await p.$eval('#vw-globe',c=>[c.width,c.height]);const bb=await cv.boundingBox();
  let hit=null;for(let y=8;y<h&&!hit;y+=10)for(let x=8;x<w&&!hit;x+=10){const r=await p.evaluate(([x,y])=>STRATA_BENCH.globeTap(x,y),[x+0.5,y+0.5]);if(r>=0)hit=[x+0.5,y+0.5,r]}
  ok(!!hit,mode+': a region can be found on it');if(!hit)continue;
  await p.mouse.move(bb.x+hit[0]*bb.width/w,bb.y+hit[1]*bb.height/h);await p.waitForTimeout(150);
  const name=(await p.$eval('#vw-at',e=>e.textContent)).trim();ok(name.length>1,mode+': the region under the pointer is named ('+name+')');
  await p.mouse.down();await p.mouse.up();await p.waitForTimeout(600);
  ok(await p.$eval('#card',c=>c.hidden),mode+': a tap closes the window');
  const head=await p.$eval('#pane-region',e=>e.textContent).catch(()=>'');ok(head.includes(name),mode+': and opens that region');
}
ok(!errs.length,'no page errors '+errs.join(';'));
await b.close();process.exit(bad?1:0)})();
