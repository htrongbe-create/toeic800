/* Test real browser practice, fail-closed and strict isolation against independent fixtures. */
const {chromium}=require('playwright'),fs=require('fs/promises'),path=require('path'),http=require('http'),assert=require('node:assert/strict'),vm=require('node:vm');
const baseline=path.resolve(process.argv[2]),overlay=path.resolve(process.argv[3]);
const exams=(process.argv[4]||'LR25,LR31,LR35').split(',');
const types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png'};
const proof=async root=>await new Promise(resolve=>{
 const server=http.createServer(async(req,res)=>{try{
   const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error();
   const b=await fs.readFile(p),h={'Content-Type':types[path.extname(p)]||'application/octet-stream','Accept-Ranges':'bytes'};
   const r=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
   if(r){const a=Number(r[1]),z=Math.min(b.length-1,r[2]?Number(r[2]):b.length-1);if(a>z){res.writeHead(416);res.end();return}res.writeHead(206,{...h,'Content-Range':'bytes '+a+'-'+z+'/'+b.length,'Content-Length':z-a+1});res.end(req.method==='HEAD'?undefined:b.subarray(a,z+1))}
   else {res.writeHead(200,{...h,'Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}
 }catch{res.writeHead(404);res.end()}});
 server.listen(0,'127.0.0.1',()=>resolve({server,url:'http://127.0.0.1:'+server.address().port}));
});
const bankFile='v86/v86-toeic.json', mapFile='v700/part2-option-reasons.js';
const K='ec-v201-exam-drill-v1', RX='ec-v700-review-v1', SK='ec-v600-strict-1', RK='ec-v600-strict-revisions-1', SEN='existing-unrelated-setting';
const seed={
 [K]:{groups:{'legacy-group':{done:true,correct:1,total:1,last:1400,answers:{legacy:0}}},lines:{'legacy-line':{done:true,last:1300}}},
 [RX]:{'question:legacy':{kind:'question',id:'legacy',exam:'LR24',part:2,group:5,line:1,wrong:true,marked:true,updated:1200}},
 [SK]:{LR24:{id:'LR24',submitted:123,audioCompleted:true,result:{correct:173}}},
 [RK]:{r1:{LR24:{id:'LR24',bankRevision:'r1',submitted:123,audioCompleted:true,result:{correct:176}}}},
 [SEN]:'unchanged'
};
const store=(p)=>p.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,JSON.parse(localStorage.getItem(k))])),Object.keys(seed));
const ensureNo=(p,r)=>p.evaluate(reasons=>!document.querySelector('.v700-option-reasons')&&reasons.every(s=>!(document.querySelector('main')||document.body).textContent.includes(s)),r);
const urlFor=(eid,group)=>'/v201/v700.html?skill=listening&exam='+eid+'&part=2&mode=questions&group='+group;
const pageErrors=[];
const setup=async(browser,which,patch,seedData=true)=>{
 const c=await browser.newContext({viewport:{width:390,height:844}});
 await c.addInitScript(({seed,seedData})=>{if(seedData&&['http:','https:'].includes(location.protocol)&&!localStorage.getItem('reason-test-seeded')){Object.entries(seed).forEach(([k,v])=>localStorage.setItem(k,JSON.stringify(v)));localStorage.setItem('reason-test-seeded','1')}Date.now=()=>1700000000000;},{seed,seedData});
 const p=await c.newPage();p.on('pageerror',e=>pageErrors.push(e.message));p.on('dialog',d=>d.accept());
 if(patch)await patch(p);
 return {c,p};
};
(async()=>{
 const bbank=JSON.parse(await fs.readFile(path.join(baseline,bankFile),'utf8')), obank=JSON.parse(await fs.readFile(path.join(overlay,bankFile),'utf8'));
 assert.deepEqual(obank,bbank,'Question/audio source changed');
 const m=JSON.parse((await fs.readFile(path.join(overlay,mapFile),'utf8')).trim().replace(/^window\.EC700OptionReasons=/,'').replace(/;$/,''));
 const qfind=(e,j)=>bbank.lessons.filter(g=>g.exam===e&&g.part===2)[j-1];
 const [a,b]=await Promise.all([proof(baseline),proof(overlay)]);let browser;
 try{
   const launch=()=>chromium.launch({headless:true,...(process.env.EC_CHROMIUM_PATH?{executablePath:process.env.EC_CHROMIUM_PATH}:{}),args:[...(process.env.EC_CHROMIUM_ARGS?JSON.parse(process.env.EC_CHROMIUM_ARGS):[]),'--autoplay-policy=no-user-gesture-required']});
   browser=await launch();
   const run=async(host,show)=>{
     const {c,p}=await setup(browser,host);let results=[];
     try{
       for(const ex of exams)for(const j of (ex==='LR34'?[1,2,25]:ex==='LR37'?[1,2,16,17,20]:[1,2])){
          const g=qfind(ex,j);assert.ok(g,ex+' must be part of the assembled release');const q=g.questions[0],row=m[q.id];assert.ok(row,'Missing complete reasons for '+q.id);
          const choice=j===1?q.correct:(q.correct+1)%3;
          if(ex==='LR37'&&j===16){await p.goto(host.url+'/v201/v700.html?skill=listening&exam=LR37&part=2&mode=check&group=16&line=2');await p.locator('#focus-main-play').waitFor({timeout:45000});await p.locator('#focus-main-play').click();await p.waitForFunction(()=>{let a=document.querySelector('audio');return a?.src.endsWith('v700-lr37-p2-16-s2.mp3')&&a.currentTime>.1&&!a.paused},{},{timeout:20000});await p.locator('#focus-main-play').click();console.log('PASS '+(show?'overlay':'baseline')+' actual verified LR37 option-A label/deadline MP3 playback');}

          await p.goto(host.url+urlFor(ex,j));await p.locator('#submit').waitFor({timeout:45000});
          assert.ok(await ensureNo(p,row.reasons),'Reasons visible before selection '+q.id);
          await p.locator('input[data-q="'+q.id+'"][value="'+choice+'"]').check();
          assert.ok(await ensureNo(p,row.reasons),'Reasons visible before submit '+q.id);
          await p.locator('#submit').click();await p.locator('.answer-note').waitFor();
          const reasonUI=p.locator('.v700-option-reasons');
          if(show){
             assert.equal(await reasonUI.count(),1);
             const texts=await reasonUI.locator('p').allTextContents();
             assert.deepEqual(texts,row.reasons.map((r,k)=>String.fromCharCode(65+k)+'. '+(q.correct===k?'Đúng':'Sai')+': '+r));
          }else{assert.equal(await reasonUI.count(),0)}
          assert.ok((await p.locator('.answer-note').innerText()).includes(q.why),'Original overall explanation still rendered');
          assert.match(await p.locator('.result').innerText(),new RegExp('^'+(j===1?1:0)+'/1'));
          assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Mobile overflows');
          const state=await store(p);
          assert.equal(state[K].groups[g.id].correct,j===1?1:0);
          assert.equal(state[K].groups[g.id].answers[q.id],choice);
          assert.deepEqual(state[K].groups['legacy-group'],seed[K].groups['legacy-group']);
          assert.deepEqual(state[K].lines,seed[K].lines);
          assert.deepEqual(state[RX]['question:legacy'],seed[RX]['question:legacy']);
          assert.deepEqual(state[SK],seed[SK]);assert.deepEqual(state[RK],seed[RK]);assert.equal(state[SEN],seed[SEN]);
          results.push(state);
          await p.locator('#retry').click();await p.locator('#submit').waitFor();
          assert.ok(await ensureNo(p,row.reasons),'Reasons visible after retry');
          console.log('PASS '+(show?'overlay':'baseline')+' '+ex+' '+(j===1?'correct':'wrong')+' '+q.id+' + overall explanation and retry');
       }
       return results;
     }finally{await c.close()}
   };
   // Run sequentially; a deterministic clock and same starting state prove byte-equivalent progress and review history.
   const old=await run(a,false);await browser.close();browser=await launch();const next=await run(b,true);await browser.close();browser=await launch();assert.deepEqual(next,old);console.log('PASS identical practice result, correct/wrong flags, review records, prior progress and strict history');
   // Fail closed on actual rendered bank mismatch; do not change canonical fixture files.
   const ex=exams[0],group=qfind(ex,1),q=group.questions[0],row=m[q.id];
   const {c,p}=await setup(browser,b,async p=>{
      await p.route('**/v86/v86-toeic.json',async route=>{
        const t=await route.fetch();const data=await t.json();
        const copy=data.lessons.find(g=>g.id===group.id).questions[0];copy.options[1].vi+=' (kiểm thử sai phiên bản)';
        await route.fulfill({response:t,json:data});
      });
   });
   try{
      await p.goto(b.url+urlFor(ex,1));await p.locator('#submit').waitFor();assert.ok(await ensureNo(p,row.reasons));
      await p.locator('input[data-q="'+q.id+'"][value="'+q.correct+'"]').check();await p.locator('#submit').click();await p.locator('.answer-note').waitFor();assert.ok(await ensureNo(p,row.reasons));
      assert.ok((await p.locator('.answer-note').innerText()).includes(q.why));console.log('PASS fail-closed browser: changed bilingual option text does not display overlay');
   }finally{await c.close()}
   // Strict uses independent entry point. Verify no overlay fetch/load, even while testing and after early submission.
   await browser.close();browser=await launch();
   const strict=await browser.newContext({viewport:{width:390,height:844}});const sp=await strict.newPage();const requested=[];
   sp.on('request',r=>requested.push(r.url()));sp.on('pageerror',e=>pageErrors.push(e.message));sp.on('dialog',d=>d.accept());
   try{
      await sp.goto(b.url+'/v600/strict.html?exam='+ex);
      await sp.waitForFunction(e=>document.querySelector('#exam')?.value===e,ex,{timeout:45000});
      await sp.evaluate(items=>items.forEach(([key,value])=>localStorage.setItem(key,JSON.stringify(value))),[[SK,seed[SK]],[RK,seed[RK]]]);
      assert.equal(await sp.evaluate(()=>typeof window.EC700OptionReasons),'undefined');
      assert.equal(await sp.locator('.v700-option-reasons').count(),0);
      await sp.locator('#check').click();await sp.waitForFunction(()=>!document.querySelector('#start').disabled,{},{timeout:60000});
      await sp.locator('#start').click();await sp.locator('#room').waitFor();assert.equal(await sp.locator('#phase').innerText(),'Listening');assert.equal(await sp.locator('#answered').innerText(),'0/200 đã trả lời');
      await sp.waitForFunction(()=>{const a=document.querySelector('audio');return a&&a.currentTime>.1&&a.src.includes('ec50/')},{},{timeout:20000});
      assert.ok(await ensureNo(sp,row.reasons));await sp.locator('[data-q]').first().check();await sp.locator('#end').click();await sp.getByRole('heading',{name:'Kết quả '+ex}).waitFor();
      assert.equal(await sp.locator('.v700-option-reasons').count(),0);assert.equal(await sp.evaluate(()=>typeof window.EC700OptionReasons),'undefined');assert.ok(!requested.some(x=>x.includes('part2-option-reasons')));
      const state=await store(sp),revData=await sp.evaluate(e=>(window.EC700Revisions?.revisions||[]).filter(r=>r.exam===e).at(-1)?.id||'base',ex);
      assert.deepEqual(state[SK].LR24,seed[SK].LR24);assert.deepEqual(state[RK].r1.LR24,seed[RK].r1.LR24);
      const attempt=revData==='base'?state[SK][ex]:state[RK][revData][ex];assert.equal(attempt.interrupted,true);assert.equal(Object.keys(attempt.answers).length,1);
      console.log('PASS strict: actual MP3, answers, early-submit result/history, no overlay script or UI');
   }finally{await strict.close()}
   assert.deepEqual(pageErrors,[]);console.log('PASS zero browser page errors');
 }finally{if(browser)await browser.close();await Promise.all([new Promise(r=>a.server.close(r)),new Promise(r=>b.server.close(r))])}
})().catch(e=>{console.error(e);process.exit(1)});
