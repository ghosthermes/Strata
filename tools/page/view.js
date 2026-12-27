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
await p.goto('file://'+path.resolve(__dirname,'../../out/game/strata.html')+'?bench');await p.waitForSelector('#begin',{timeout:60000});
await p.click('#begin');await p.waitForTimeout(500);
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
  // a seat whose spot is on the screen, with nothing of the page over it (a town under the
  // tracker's rows took the tap for the row, and its card then stood over the map): the tile there is that seat's, and a tap opens its region
  const hit=await p.evaluate(([w,h,x,y])=>{const bare=at=>{const e=document.elementFromPoint(x+at[0],y+at[1]);return !!e&&e.tagName==='CANVAS'};const seats=STRATA_BENCH.seats();for(const [r,i] of seats){const at=STRATA_BENCH.projAt(i);if(at&&at[0]>30&&at[1]>30&&at[0]<w-60&&at[1]<h-60&&bare(at))return {r,i,at,cell:STRATA_BENCH.projCell(at[0],at[1])}}return null},[box.width,box.height,box.x,box.y]);
  ok(!!hit&&hit.cell===hit.i,mode+': a seat\'s spot on the screen reads back as its own tile'+(hit?' ('+hit.i+')':''));
  if(hit){await p.mouse.click(box.x+hit.at[0],box.y+hit.at[1]);await p.waitForTimeout(500);
    ok(await p.evaluate(r=>STRATA_BENCH.sel()===r,hit.r),mode+': a tap there opens that region')}
  P=await p.evaluate(()=>STRATA_BENCH.proj());
  await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();await p.mouse.move(box.x+box.width/2+120,box.y+box.height/2+40,{steps:6});await p.mouse.up();await p.waitForTimeout(400);
  const P2=await p.evaluate(()=>STRATA_BENCH.proj());ok(Math.abs(P2.lon0-P.lon0)>0.01,mode+': a drag turns the world ('+(P2.lon0-P.lon0).toFixed(3)+' rad)');
  // (a world can open with the view already drawn back as far as it goes, so the wheel goes in first)
  await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.wheel(0,-400);await p.waitForTimeout(400);
  const P2b=await p.evaluate(()=>STRATA_BENCH.proj());
  await p.mouse.wheel(0,400);await p.waitForTimeout(400);
  const P3=await p.evaluate(()=>STRATA_BENCH.proj());ok(P2b.S>P2.S*1.2&&P3.S<P2b.S/1.2,mode+': the wheel zooms in and out ('+Math.round(P2.S)+' to '+Math.round(P2b.S)+' to '+Math.round(P3.S)+')');
}
await open();await p.click('[data-proj=""]');await p.waitForTimeout(300);await p.click('#vw-back');await p.waitForTimeout(800);
const back=await p.evaluate(()=>({on:STRATA_BENCH.proj().on,cls:document.body.classList.contains('proj'),v:STRATA_BENCH.view()}));
ok(!back.on&&!back.cls&&back.v.zoom>=1,'the play map\'s own projection comes back (zoom '+back.v.zoom.toFixed(2)+')');
ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('strata-view')).proj==='') ,'the choice is kept on this device');
// item 860 (Raven, 23 Dec: "the ocean wave texture seems to tile with the authagraph instead of the globe meridians"): on a
// projected map the swell is counted across the sphere, from a texture of every tile's place on it laid out once
{const ms=await p.evaluate(()=>STRATA_BENCH.sphMs());ok(ms>0&&ms<3000,'the sea on a projected map is counted across the sphere (its texture laid out once, in '+Math.round(ms)+' ms)')}
// item 849 (Raven, 23 Dec, with a picture of leaning towers: "isometric graphics seem to be getting skewed instead of being signpost
// 2ds in globe mode"): the ground was laid on the sphere in strips a little out of step, which sliced a building into a lean
{const t=await p.evaluate(()=>STRATA_BENCH.tear());ok(t<0.05,'the plane lies on the sphere whole: two points a hundredth of a tile apart land no farther than '+t.toFixed(3)+' of a tile from one another')}
{const [k,far]=await p.evaluate(()=>STRATA_BENCH.kink(165.3,200)),[k2]=await p.evaluate(()=>STRATA_BENCH.kink(247.5,143.2));ok(k>0.1&&far<0.31&&k2<k,'the lines where the unfolding bends are known to the page: by a corner the plane turns '+k.toFixed(2)+' rad across one, at an edge\'s middle '+k2.toFixed(2))}
// item 766: on a projected map the names are flat signposts over it, none lettered on the bent plane
for(const mode of ['globe','plain','mercator']){
  await p.evaluate(m=>STRATA_BENCH.projSet(m),mode);await p.waitForTimeout(1200);
  if(mode==='globe'){for(let i=0;i<12;i++){if((await p.evaluate(()=>STRATA_BENCH.proj().S))<240)break;await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.wheel(0,300);await p.waitForTimeout(300)}await p.waitForTimeout(600)}
  const G=await p.evaluate(()=>({s:STRATA_BENCH.signs(),P:STRATA_BENCH.proj(),cv:!!document.getElementById('projsign')&&getComputedStyle(document.getElementById('projsign')).display,w:document.getElementById('map').parentElement.clientWidth,h:document.getElementById('map').parentElement.clientHeight}));
  ok(G.cv==='block'&&G.s.length>=3,mode+': names stand as signposts over the map ('+G.s.length+')');
  let clash=0;for(let a=0;a<G.s.length;a++)for(let c=a+1;c<G.s.length;c++){const A=G.s[a],B=G.s[c];if(Math.abs(A[1]-B[1])<(A[3]+B[3])/2&&Math.abs(A[2]-B[2])<16)clash++}
  ok(clash===0,mode+': no name stands on another');
  if(mode==='globe'){const out=G.s.filter(s=>Math.max(Math.hypot(s[1]-s[3]/2-G.w/2,s[2]-G.h/2),Math.hypot(s[1]+s[3]/2-G.w/2,s[2]-G.h/2))>G.P.S);
    ok(G.P.S<G.h/2&&out.length===0,'globe: every name lies on the face turned to you, none past its edge');
    ok(G.s.every(s=>s[4]>0&&s[4]<=1),'globe: names fade toward the rim and never past it')}
}
await p.evaluate(()=>STRATA_BENCH.projSet(''));await p.waitForTimeout(800);
ok(await p.evaluate(()=>getComputedStyle(document.getElementById('projsign')).display==='none'),'the signposts go when the play map\'s own projection comes back');
// item 767: a turning globe leaves the plane under it where it is, so no tile is redrawn on other pixels
await p.evaluate(()=>STRATA_BENCH.projSet('globe'));await p.waitForTimeout(1200);
{const a=await p.evaluate(()=>STRATA_BENCH.proj());let whole=true;
 await p.mouse.move(box.x+box.width/2-60,box.y+box.height/2);await p.mouse.down();
 for(let k=1;k<=20;k++){await p.mouse.move(box.x+box.width/2-60+k*2,box.y+box.height/2);await p.waitForTimeout(60);const q=await p.evaluate(()=>STRATA_BENCH.proj());if(q.ox!==Math.round(q.ox)||q.oy!==Math.round(q.oy)||(q.cw*16)!==Math.round(q.cw*16))whole=false}
 await p.mouse.up();await p.waitForTimeout(400);const z=await p.evaluate(()=>STRATA_BENCH.proj());
 ok(Math.abs(z.lon0-a.lon0)>0.02&&whole,'globe: through a turn the plane sits on whole pixels and a tile keeps its width');
 ok(z.boxes-a.boxes<=6,'globe: twenty steps of a turn move the plane\'s box '+(z.boxes-a.boxes)+' times, not twenty');
 ok(z.frames>a.frames,'globe: and the world is still painted as it turns ('+(z.frames-a.frames)+' frames)')}
// item 843: a turn north or south inside the kept box draws and sends no layer; they are drawn once when it rests
// (item 844: the turn's first step cuts one roomy box, so one move and one sending are its due)
{await p.waitForTimeout(2500);const a=await p.evaluate(()=>STRATA_BENCH.proj());
 await p.mouse.move(box.x+box.width/2,box.y+box.height/2-30);await p.mouse.down();
 for(let k=1;k<=12;k++){await p.mouse.move(box.x+box.width/2,box.y+box.height/2-30+k*4);await p.waitForTimeout(40)}   // (a frame a step: steps that land in one frame are one move, and that one cuts the box)
 const d=await p.evaluate(()=>STRATA_BENCH.proj());await p.mouse.up();
 ok(Math.abs(d.lat0-a.lat0)>0.01&&d.kept&&d.boxes-a.boxes<=1,'globe: a turn north or south keeps the plane\'s box ('+(d.boxes-a.boxes)+' moves)');
 ok(d.ups-a.ups<=2,'globe: and sends the card no layer while it turns ('+(d.ups-a.ups)+' sent)');
 await p.waitForFunction(u=>STRATA_BENCH.proj().ups>u&&!STRATA_BENCH.proj().rest,d.ups,{timeout:30000}).then(()=>ok(true,'globe: the layers are drawn again once the turn rests'),()=>ok(false,'globe: the layers are drawn again once the turn rests'))}
// item 844 (Raven, 23 Dec: "the globe still extreme flickers if you move it for more than like a couple seconds with wasd"):
// a long turn cuts few boxes, each with room; the card reads the old box until the new one is whole, so every
// step is painted; the ground comes whole and stays whole; the box is cut close again at rest
{await p.waitForTimeout(1500);const a=await p.evaluate(()=>STRATA_BENCH.proj());let froze=0,roomy=0,last=a.places;
 await p.mouse.move(box.x+box.width/2-200,box.y+box.height/2);await p.mouse.down();
 for(let k=1;k<=40;k++){await p.mouse.move(box.x+box.width/2-200+k*10,box.y+box.height/2);
  const q=await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(STRATA_BENCH.proj())))));
  if(q.places===last)froze++;last=q.places;if(q.roomy)roomy++}
 const d=await p.evaluate(()=>STRATA_BENCH.proj());await p.mouse.up();
 ok(d.boxes-a.boxes<=3&&roomy>=38,'globe: a long turn cuts its box with room, and seldom ('+(d.boxes-a.boxes)+' boxes in 40 steps)');
 ok(froze===0,'globe: and no step of it stands still on the screen ('+froze+' stood)');
 ok(d.sent[2]-a.sent[2]<=d.boxes-a.boxes,'globe: the map is sent once a box, no more ('+(d.sent[2]-a.sent[2])+' sent)');
 await p.waitForFunction(()=>{const P=STRATA_BENCH.proj();return !P.rest&&!P.roomy&&!P.pend},null,{timeout:30000}).then(()=>ok(true,'globe: at rest the box is cut close again'),()=>ok(false,'globe: at rest the box is cut close again'));
 await p.waitForTimeout(1500);const h0=await p.evaluate(()=>[STRATA_BENCH.view().holes,STRATA_BENCH.proj().sent[0]]);await p.waitForTimeout(1500);const h1=await p.evaluate(()=>[STRATA_BENCH.view().holes,STRATA_BENCH.proj().sent[0]]);
 ok(h1[0]===h0[0]&&h1[1]===h0[1],'globe: the ground comes whole and is then left alone ('+(h1[0]-h0[0])+' holes, '+(h1[1]-h0[1])+' sendings more)')}
await p.evaluate(()=>STRATA_BENCH.projSet(''));await p.waitForTimeout(600);
// the map's own list of views carries the choice too (Raven, 22 Dec: the options could not be found)
await p.click('#modebtn');await p.waitForSelector('#modemenu [data-shape=globe]');await p.click('#modemenu [data-shape=globe]');await p.waitForTimeout(1200);
let M=await p.evaluate(()=>({P:STRATA_BENCH.proj(),open:!document.getElementById('modemenu').hidden,on:document.querySelector('#modemenu [data-shape=globe]').getAttribute('aria-pressed')}));
ok(M.P.on&&M.P.mode===0&&M.open&&M.on==='true','the list of map views turns the world into a globe and marks it');
await p.click('#modemenu [data-shape=""]');await p.waitForTimeout(600);await p.keyboard.press('Escape');
ok(!(await p.evaluate(()=>STRATA_BENCH.proj().on)),'and back to the play map\'s own');
// before any world is made (the title menu's Settings, item 700): the row is there, and the
// choice made there is the shape the game opens in
await p.click('#play');await p.waitForFunction(()=>!!localStorage.getItem('strata-save'),null,{timeout:60000});await p.waitForTimeout(600);
await p.goto('about:blank');await p.goto('file://'+path.resolve(__dirname,'../../out/game/strata.html')+'?bench');await p.waitForSelector('#continue',{timeout:60000});
await p.click('#titleset');await p.waitForSelector('#set-view');await p.click('#set-view');await p.waitForTimeout(300);
const row=await p.$$eval('#vw-proj [data-proj]',xs=>xs.map(x=>x.dataset.proj+(x.disabled?'!':'')));
ok(row.join()===',globe,plain,mercator','with no world made, View still offers the four projections ('+row.join()+')');
await p.click('[data-proj=globe]');await p.waitForTimeout(300);
ok(await p.evaluate(()=>JSON.parse(localStorage.getItem('strata-view')).proj==='globe'&&document.querySelector('[data-proj=globe]').getAttribute('aria-pressed')==='true'&&!!document.getElementById('set-view')===false),'the choice is marked and kept with no world to draw');
await p.click('#vw-back');await p.waitForSelector('#set-back');await p.click('#set-back');await p.waitForSelector('#continue');await p.click('#continue');
await p.waitForFunction(()=>{const P=STRATA_BENCH.proj();return P.on&&P.mode===0&&P.frames>0},null,{timeout:120000}).then(()=>ok(true,'the continued game opens as a globe'),()=>ok(false,'the continued game opens as a globe'));
await p.evaluate(()=>STRATA_BENCH.projSet(''));
// item 846 (Raven, 23 Dec, with a recording of the start screen: "globe still flickers particularly on zooms and motion. sometimes
// looks like the wrap inverts"): the start sheet is painted a frame after the map, and was sent to the card under the new box
// while it still held the old one, so for a frame the globe showed other lands at another size
{const cx=await b.newContext({viewport:{width:1280,height:720}}),p=await cx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto('file://'+path.resolve(__dirname,'../../out/game/strata.html')+'?bench');await p.waitForSelector('#begin',{timeout:60000});await p.waitForTimeout(600);await p.evaluate(()=>STRATA_BENCH.projSet('globe'));await p.waitForTimeout(2500);
 const m=await (await p.$('#map')).boundingBox();await p.mouse.move(m.x+m.width/2,m.y+m.height/2);const a=await p.evaluate(()=>STRATA_BENCH.proj());
 // item 847 (Raven, 23 Dec: "the 2d map name signposts flicker and reposition during map movements too eagerly. the repositioning
 // is good but should happen less frequently"): through a turn a name keeps the spot it has; all are settled again at rest
 {const turn=async st=>{await p.evaluate(v=>STRATA_BENCH.signStick(v),st);await p.waitForTimeout(900);const s0=await p.evaluate(()=>STRATA_BENCH.signStat());
   await p.mouse.move(m.x+m.width/2,m.y+m.height/2);await p.mouse.down();for(let k=1;k<=60;k++){await p.mouse.move(m.x+m.width/2+k*6,m.y+m.height/2+Math.sin(k/8)*100);await p.waitForTimeout(30)}
   const s1=await p.evaluate(()=>STRATA_BENCH.signStat());for(let k=60;k>=0;k-=6)await p.mouse.move(m.x+m.width/2+k*6,m.y+m.height/2);await p.mouse.up();await p.waitForTimeout(1200);
   return s1.moves+s1.flips-s0.moves-s0.flips};
  const was=await turn(false),is=await turn(true),n=await p.evaluate(()=>STRATA_BENCH.signs().length);
  ok(is<=Math.max(3,was/2)&&n>=1,'globe names: through a turn far fewer change spot or blink than when each paint settled them afresh ('+was+' before, '+is+' now, '+n+' standing at rest)');
  await p.mouse.move(m.x+m.width/2,m.y+m.height/2)}
 for(const d of [-300,-300,-300,300,300,300,300]){await p.mouse.wheel(0,d);await p.waitForTimeout(700)}
 await p.mouse.down();for(let k=1;k<=10;k++)await p.mouse.move(m.x+m.width/2+k*12,m.y+m.height/2);await p.mouse.up();await p.waitForTimeout(2500);
 const z=await p.evaluate(()=>STRATA_BENCH.proj());
 ok(z.boxes-a.boxes>=5&&z.early===0&&!z.pend,'start screen globe: through zooms and a turn the sheet is never sent under a box it was not painted for ('+(z.boxes-a.boxes)+' boxes, '+z.early+' early)');
 // every layer, in a game too: zooms, a drag, held keys, and zooming through a turn (a second box cut while the first is drawn)
 await p.click('#begin');await p.waitForTimeout(500);for(let i=0;i<4&&!(await p.$eval('#card',c=>c.hidden));i++){const go=await p.$('#card #goon');if(go)await go.click().catch(()=>{});else await p.keyboard.press('Escape');await p.waitForTimeout(200)}await p.evaluate(()=>{try{strataPanel.close()}catch(e){}});await p.waitForTimeout(2000);
 await p.keyboard.press('Space');await p.mouse.move(m.x+m.width/2,m.y+m.height/2);
 // (item 932: a zoom now stays in its box; this check wants many boxes cut through a turn, so it runs the old way, a box a zoom step)
 await p.evaluate(()=>STRATA_BENCH.projExact(true));const g0=await p.evaluate(()=>STRATA_BENCH.proj());
 for(const d of [-300,-300,300,300,-300]){await p.mouse.wheel(0,d);await p.waitForTimeout(500)}
 await p.mouse.down();for(let k=1;k<=30;k++){await p.mouse.move(m.x+m.width/2+k*8,m.y+m.height/2+Math.sin(k/6)*100);await p.waitForTimeout(30)}await p.mouse.up();
 for(let i=0;i<8;i++){await p.keyboard.down('d');await p.mouse.wheel(0,i%2?300:-300);await p.waitForTimeout(500);await p.keyboard.up('d')}await p.waitForTimeout(2500);
 const g=await p.evaluate(()=>STRATA_BENCH.proj());await p.evaluate(()=>STRATA_BENCH.projExact(false));
 ok(g.boxes-g0.boxes>=8&&g.off.every(n=>n===0),'globe in a running game: no frame is placed by one box while a layer holds another ('+(g.boxes-g0.boxes)+' boxes, off '+g.off.join(',')+')');
 // item 932 (Raven's trial, 23 Dec: the globe is smooth left alone and every long hold falls at a new box): a zoom keeps its box
 // while the scale stays near the box's own, and the box is cut close once the zoom rests
 {await p.waitForTimeout(1500);const z0=await p.evaluate(()=>STRATA_BENCH.proj());
  for(let i=0;i<3;i++){await p.mouse.wheel(0,-100);await p.waitForTimeout(350)}const z1=await p.evaluate(()=>STRATA_BENCH.proj());
  for(let i=0;i<60&&(await p.evaluate(b=>{const q=STRATA_BENCH.proj();return q.boxes===b||q.pend||q.rest>0},z1.boxes));i++)await p.waitForTimeout(500);   /* (the rest is counted in frames, and a frame is long where there is no card) */const z2=await p.evaluate(()=>STRATA_BENCH.proj());
  ok(z1.S>z0.S*1.3&&z1.boxes-z0.boxes<=1&&z1.off.every(n=>n===0),'(932) three notches of zoom cut at most one box ('+(z1.boxes-z0.boxes)+'), where each cut one');
  ok(z2.boxes>z1.boxes&&!z2.roomy&&!z2.pend&&z2.off.every(n=>n===0),'(932) at rest the box is cut close for the new scale ('+(z2.boxes-z1.boxes)+' more, roomy '+z2.roomy+', waiting '+z2.pend+', off '+z2.off.join(',')+')');}
 // item 885 (Raven, 23 Dec: "the wasd panning speed (at least for globe mode) is too fast at maximum zoom out, and appropriate
 // and the more zoomed in levels"): far out the keys' pace follows the globe's size, close in it is the box's as before
 {const far=await p.evaluate(()=>{document.querySelector('#mapzoom [data-z="0"]').click();return [STRATA_BENCH.panPace(),STRATA_BENCH.proj().S]});
  for(let i=0;i<14;i++){await p.mouse.wheel(0,-300);await p.waitForTimeout(80)}await p.waitForTimeout(500);
  const near=await p.evaluate(()=>[STRATA_BENCH.panPace(),STRATA_BENCH.proj().S]);
  ok(far[0]/far[1]>1.2&&far[0]/far[1]<1.3&&near[0]>2*far[0]&&near[0]/near[1]<1,'held keys turn the globe calmly far out ('+(far[0]/far[1]*57.3).toFixed(0)+' degrees a second) and move it a box in about a second close in ('+near[0].toFixed(0)+' px a second)')}
 // items 900, 901 (Raven, 23 Dec, on Mercator: "some of my city's buildings appear on the sea. some buildings redraw before my eyes,
 // even while still", "the building redraw sometimes moves the buildings around"): Mercator draws its plane finer as the view goes
 // north or south, and buildings were sized and laid out by that; now only the zoom sets their size
 {await p.evaluate(()=>STRATA_BENCH.projSet('mercator'));await p.waitForTimeout(2500);
  const rd=()=>p.evaluate(()=>[STRATA_BENCH.townStep()[2],STRATA_BENCH.proj().cw,STRATA_BENCH.proj().lat0]);const a=await rd();
  await p.keyboard.down(a[2]>0?'s':'w');await p.waitForTimeout(1500);await p.keyboard.up(a[2]>0?'s':'w');await p.waitForTimeout(2500);const c=await rd();
  ok(c[0]===a[0]&&Math.abs(c[2]-a[2])>0.05,'on Mercator a pan north or south leaves the buildings their size (unit '+a[0]+' and '+c[0]+', the plane drawn at '+a[1]+' then '+c[1]+' px a tile)')}
 await p.close()}
ok(!errs.length,'no page errors '+errs.join(';'));
await b.close();process.exit(bad?1:0)})();
