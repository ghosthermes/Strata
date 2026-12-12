// Page test, item 428: the play map drawn in the projection picked in the View window (Raven,
// 12 Dec: a preview alone was "kinda useless"). For the globe, the plain rectangle and the
// Mercator: the generator's unfolding runs back exactly, the map is drawn, a seat's own spot on
// the screen is that seat's tile, a tap there opens its region, a drag turns the world and the
// wheel scales it; the play map's own projection comes back as it was. Run after
// `cargo run --release --bin strata -- game`:
//   node tools/page/view.js
const path=require('path');const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();let bad=0;const ok=(g,w)=>{console.log((g?'ok   ':'FAIL ')+w);if(!g)bad++};
const p=await b.newPage({viewport:{width:1280,height:720}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+path.resolve(__dirname,'../../out/game/strata.html')+'?bench');await p.waitForSelector('#begin',{timeout:60000});await p.click('#begin');await p.waitForTimeout(500);
for(let i=0;i<4&&!(await p.$eval('#card',c=>c.hidden));i++){const go=await p.$('#card #goon');if(go)await go.click().catch(()=>{});else await p.keyboard.press('Escape');await p.waitForTimeout(200)}
const ck=await p.evaluate(()=>STRATA_BENCH.pjCheck());
ok(ck.worst<0.006&&ck.back<1e-6,`the unfolding matches the engine's tile points (worst ${ck.worst.toFixed(4)}) and runs back to the same tile (${ck.back.toExponential(1)})`);
const plane=await p.evaluate(()=>STRATA_BENCH.view());
const open=async()=>{await p.click('#brand');await p.waitForTimeout(300);await p.click('#m-view');await p.waitForTimeout(500)};
const box=await (await p.$('#map')).boundingBox();
for(const mode of ['globe','plain','mercator']){
  await open();await p.click('[data-proj='+mode+']');await p.waitForTimeout(300);await p.click('#vw-back');await p.waitForTimeout(1200);
  let P=await p.evaluate(()=>STRATA_BENCH.proj());
  ok(P.on&&P.mode===['globe','plain','mercator'].indexOf(mode)&&P.frames>0,mode+': the play map is drawn in it ('+P.frames+' frames, the plane drawn over '+P.pb.join('x')+')');
  ok(await p.evaluate(()=>document.body.classList.contains('proj')&&getComputedStyle(document.getElementById('proj')).display==='block'),mode+': the projected map is shown');
  // a seat whose spot is on the screen: the tile there is that seat's, and a tap opens its region
  const hit=await p.evaluate(([w,h])=>{const seats=STRATA_BENCH.seats();for(const [r,i] of seats){const at=STRATA_BENCH.projAt(i);if(at&&at[0]>30&&at[1]>30&&at[0]<w-60&&at[1]<h-60)return {r,i,at,cell:STRATA_BENCH.projCell(at[0],at[1])}}return null},[box.width,box.height]);
  ok(!!hit&&hit.cell===hit.i,mode+': a seat\'s spot on the screen reads back as its own tile'+(hit?' ('+hit.i+')':''));
  if(hit){await p.mouse.click(box.x+hit.at[0],box.y+hit.at[1]);await p.waitForTimeout(500);
    ok(await p.evaluate(r=>STRATA_BENCH.sel()===r,hit.r),mode+': a tap there opens that region')}
  P=await p.evaluate(()=>STRATA_BENCH.proj());
  await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.mouse.move(box.x+box.width/2+120,box.y+box.height/2+40,{steps:6});await p.mouse.up();await p.waitForTimeout(400);
  const P2=await p.evaluate(()=>STRATA_BENCH.proj());ok(Math.abs(P2.lon0-P.lon0)>0.01,mode+': a drag turns the world ('+(P2.lon0-P.lon0).toFixed(3)+' rad)');
  await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.wheel(0,400);await p.waitForTimeout(400);
  const P3=await p.evaluate(()=>STRATA_BENCH.proj());ok(P3.S<P2.S/1.2,mode+': the wheel zooms out ('+Math.round(P2.S)+' to '+Math.round(P3.S)+')');
}
await open();await p.click('[data-proj=""]');await p.waitForTimeout(300);await p.click('#vw-back');await p.waitForTimeout(800);
const back=await p.evaluate(()=>({on:STRATA_BENCH.proj().on,cls:document.body.classList.contains('proj'),v:STRATA_BENCH.view()}));
ok(!back.on&&!back.cls&&back.v.zoom>=1,'the play map\'s own projection comes back (zoom '+back.v.zoom.toFixed(2)+')');
ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('strata-view')).proj==='') ,'the choice is kept on this device');
ok(!errs.length,'no page errors '+errs.join(';'));
await b.close();process.exit(bad?1:0)})();
