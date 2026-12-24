const fs=require('fs');const {chromium}=require('/home/user/strata/node_modules/playwright'.replace('/home/user/strata/node_modules/',''));
const OLD='file:///tmp/mainwt/out/game/strata.html?turbo',NEW='file:///home/user/strata/out/game/strata.html?turbo';
const dec=c=>JSON.parse(Buffer.from(c.replace(/^STRATA\./,''),'base64url').toString('utf8'));
(async()=>{const b=await chromium.launch();
 await Promise.all([[7,80],[42,120],[11,160]].map(async([w,e])=>{
  const p=await(await b.newContext({viewport:{width:1280,height:720}})).newPage();
  await p.goto(OLD+`#world=${w}&era=${e}`);await p.waitForSelector('#begin',{timeout:120000});await p.click('#begin');await p.waitForTimeout(400);
  // play on, giving the first answer to every question and closing every card
  const r=await p.evaluate(async()=>{const S=window.__strata;let asked=0;for(let i=0;i<70*12;i++){const F=S.frame();const d=document.querySelector('[data-opt="0"]:not([disabled])');if(d&&d.getClientRects().length&&!d.classList.contains('chosen')){d.click();asked++;}S.month();if(i%40==0)await new Promise(r=>setTimeout(r,0));}return {y:S.frame().y,asked,reigns:S.frame().seat.reigns.length,over:S.frame().seat.over};});
  for(let i=0;i<4&&!(await p.$eval('#card',x=>x.hidden));i++){await p.keyboard.press('Escape');await p.waitForTimeout(150);}
  if(!(await p.$eval('#card',x=>x.hidden)))await p.evaluate(()=>{document.getElementById('card').hidden=true});
  await p.click('#savebtn');await p.waitForSelector('#savecode');const c=await p.$eval('#savecode',t=>t.value);const d=dec(c);
  const q=await(await b.newContext({viewport:{width:1280,height:720}})).newPage();
  await q.goto(NEW);await q.waitForSelector('#begin, #continue',{timeout:120000});await q.evaluate(c=>localStorage.setItem('strata-save',c),c);await q.goto('about:blank');await q.goto(NEW);await q.waitForSelector('#continue',{timeout:120000});await q.click('#continue');
  await q.waitForFunction(()=>document.getElementById('loading').hidden&&!document.getElementById('card').classList.contains('title'),null,{timeout:240000});await q.waitForTimeout(500);
  const g=await q.evaluate(()=>{const c=document.getElementById('card');return{y:__strata.frame().y,drift:!c.hidden&&!!c.querySelector('.drift')}});
  console.log(w,e,JSON.stringify(r),'eng',d.e,'ops',(d.o||d.ops||[]).length,Object.keys(d).join(),'->',JSON.stringify(g));
 }));await b.close();})();
