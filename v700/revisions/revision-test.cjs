const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),vm=require('node:vm');
const root=path.resolve(process.argv[2]),types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp'};
const sparseCache=new Map();
async function localRead(p){try{return await fs.readFile(p)}catch(e){const rel=path.relative(root,p);if(!process.argv.includes('--sparse')||!(/^[A-Za-z0-9_.\/-]+\.(?:html|js|css|json|jpg|jpeg|png|webp|mp3)$/.test(rel))||rel.includes('..')||rel.includes('revision'))throw e;const run=require('node:util').promisify(require('node:child_process').execFile);if(!sparseCache.has(rel))sparseCache.set(rel,run('curl',['-fsSL','--max-time','15','https://htrongbe-create.github.io/toeic800/'+rel],{encoding:'buffer',maxBuffer:20*1024*1024}).then(x=>x.stdout));return await sparseCache.get(rel)}}
(async()=>{
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'))).lessons;
 const core={window:{}};vm.runInNewContext(await fs.readFile(path.join(root,'v86/exam-v86-core.js'),'utf8'),core);vm.runInNewContext(await fs.readFile(path.join(root,'v700/revision-data.js'),'utf8'),core);vm.runInNewContext(await fs.readFile(path.join(root,'v700/revision-core.js'),'utf8'),core);
 const view=core.ECRevisionBank.build(bank,core.window.EC700Revisions),lr25Current=view.current('LR25');assert.notEqual(lr25Current,'base');
 const activeCases=new Map();for(const v of core.window.EC700Revisions.revisions)for(const p of v.replacements)activeCases.set(v.exam+'|'+p.baseGroupId,{e:v.exam,revision:v.id,old:bank.find(g=>g.id===p.baseGroupId),n:p.group});const cases=[...activeCases.values()];
 const grade=(exam,answers)=>JSON.parse(JSON.stringify(core.ECExam86.grade(core.ECExam86.parseExam(view.resolve(exam,'base'),exam),answers)));
 const strict={},guided={course:{1:true},studio:{demo:{draft:'keep'}},vocab:{word:{due:1}},exams:{},extra:{preserve:true}},drill={groups:{},lines:{}},review={};
 const now=Date.now()-100000;
 for(const {e,old,n} of cases){
  const id=old.questions[0].id,part=old.part,index=view.resolve(e,'base').filter(g=>g.part===part).findIndex(g=>g.id===old.id)+1;
  strict[e]||={id:e,start:now,answers:{},audioCompleted:true,submitted:now+1000,interrupted:false};
  guided.exams[e]||={start:now,answers:{},idx:0,flagged:{},submitted:now+1000};
  strict[e].answers[id]=old.questions[0].correct;
  guided.exams[e].answers[id]=old.questions[0].correct;guided.exams[e].flagged[id]=true;
  guided.exams[e].idx=core.ECExam86.parseExam(view.resolve(e,'base'),e).groups.find(g=>g.id===old.id).questions[0].number-1;
  drill.groups[old.id]={done:true,correct:1,total:1,answers:{[id]:old.questions[0].correct}};
  review['question:'+id]={kind:'question',id,exam:e,part,group:index,line:1,marked:true,wrong:false,updated:now};
  if(old.source.length){const sid=old.source[0].id;drill.lines[sid]={done:true};review['line:'+sid]={kind:'line',id:sid,exam:e,part,group:index,line:1,wrong:true,updated:now}}
 }
 for(const e of Object.keys(strict)){strict[e].result=grade(e,strict[e].answers);guided.exams[e].result=grade(e,guided.exams[e].answers)}
 const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await localRead(p),ht={'Content-Type':types[path.extname(p)]||'application/octet-stream','Accept-Ranges':'bytes','Content-Length':b.length};const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);if(range){const a=+range[1],z=range[2]?Math.min(+range[2],b.length-1):b.length-1;res.writeHead(206,{...ht,'Content-Range':`bytes ${a}-${z}/${b.length}`,'Content-Length':z-a+1});res.end(req.method==='HEAD'?undefined:b.subarray(a,z+1))}else{res.writeHead(200,ht);res.end(req.method==='HEAD'?undefined:b)}}catch{res.writeHead(404);res.end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{const origin='http://127.0.0.1:'+server.address().port;browser=await chromium.launch(process.argv.includes('--sparse')?{headless:true,executablePath:'/tmp/chromium',args:require('/tmp/v700-vocab-agent/node_modules/@sparticuz/chromium').args}:{headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());const goto=p=>page.goto(origin+p,{waitUntil:'domcontentloaded'});
 await goto('/v700/index.html#exam');await page.locator('#examGrid').waitFor();await page.evaluate(({strict,guided,drill,review})=>{for(const [k,v] of Object.entries({'ec-v600-strict-1':strict,'english-compass-v120-state-v1':guided,'ec-v201-exam-drill-v1':drill,'ec-v700-review-v1':review}))localStorage.setItem(k,JSON.stringify(v))},{strict,guided,drill,review});
 const stored=k=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'{}'),k);
 for(const e of Object.keys(strict)){
  await goto('/v600/strict.html?exam='+e);await page.locator('[data-revision="base"]').waitFor({timeout:45000});await page.locator('[data-revision="base"]').click();await page.locator('#review h2').waitFor();assert.match(await page.locator('#review').textContent(),/Bản lưu trữ/);
  const parsed=core.ECExam86.parseExam(view.resolve(e,'base'),e);
  for(const c of cases.filter(c=>c.e===e)){
   const group=parsed.groups.find(g=>g.id===c.old.id);
   for(const old of group.questions){
    // Archived review groups use collapsed <details>, so ARIA heading roles may be hidden.
    // Match the complete DOM heading including its official number and original stem.
    const headings=await page.locator('#review .s-explain h4').allTextContents();
    const matches=headings.map((value,i)=>[value,i]).filter(([value])=>value===old.number+'. '+old.en);
    assert.equal(matches.length,1,'exact archived heading '+old.number+' '+old.en);
    const el=page.locator('#review .s-explain').nth(matches[0][1]);
    assert.ok((await el.textContent()).includes(old.en));for(const option of old.options)assert.ok((await el.textContent()).includes(option.en));
   }
  }
 }
 assert.deepEqual(await stored('ec-v600-strict-1'),strict);console.log('PASS archived strict results and exact old questions across '+Object.keys(strict).length+' affected exams, old records unchanged');
 for(const c of cases){const {e,old,n}=c,part=old.part,index=view.resolve(e,'base').filter(g=>g.part===part).findIndex(g=>g.id===old.id)+1,skill=part===2?'listening':'reading';
  if(part===2){
   for(let i=0;i<n.source.length;i++){await goto('/v201/v700.html?skill=listening&exam='+e+'&part=2&mode=check&group='+index+'&line='+(i+1));await page.locator('#focus-main-play').waitFor({timeout:45000});await page.locator('#focus-main-play').click();await page.waitForFunction(p=>{let a=document.querySelector('audio');return a?.src.endsWith(p)&&a.currentTime>.08&&!a.paused},n.source[i].plannedAudio,{timeout:20000});await page.locator('#focus-main-play').click()}
   console.log('PASS revised actual P2 MP3 playback '+e+' all four source/option clips');
  }
  await goto('/v201/v700.html?skill='+skill+'&exam='+e+'&part='+part+'&mode=questions&group='+index);await page.locator('[data-q]').first().waitFor({timeout:45000});assert.equal(await page.locator('[data-q]').first().getAttribute('data-q'),n.questions[0].id);
  if(part===5&&e==='LR24'){await page.locator('[data-q]').nth((n.questions[0].correct+1)%4).check();await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();await page.locator('.answer-note').first().waitFor();assert.equal((await stored('ec-v201-exam-drill-v1')).groups[n.id].correct,0);await page.locator('#retry').click();}
  for(const q of n.questions)await page.locator('[data-q="'+q.id+'"]').nth(q.correct).check();await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();await page.locator('.answer-note').first().waitFor();assert.ok((await page.locator('main').textContent()).includes(n.questions[0].options[n.questions[0].correct].en));
  await goto('/v201/v700.html?skill='+skill+'&review=1');await page.getByRole('link',{name:e+' · Part '+part+' · Nhóm '+index+' · Bản lưu trữ'}).first().waitFor();const h=await page.getByRole('link',{name:e+' · Part '+part+' · Nhóm '+index+' · Bản lưu trữ'}).first().getAttribute('href');assert.match(h,/revision=base/);
  await goto('/v201/v700.html?skill='+skill+'&exam='+e+'&part='+part+'&mode=questions&group='+index+'&revision=base');await page.locator('[data-q]').first().waitFor();assert.equal(await page.locator('[data-q]').first().getAttribute('data-q'),old.questions[0].id);assert.ok((await page.locator('main').textContent()).includes('Bản lưu trữ'));
  if(part===2&&(!process.argv.includes('--sparse')||process.argv.includes('--full-revision-preflight'))){await goto('/v201/v700.html?skill=listening&exam='+e+'&part=2&mode=check&group='+index+'&line=1&revision=base');await page.locator('#focus-main-play').waitFor({timeout:45000});await page.locator('#focus-main-play').click();await page.waitForFunction(n=>{let a=document.querySelector('audio');return a?.src.endsWith(n)&&a.currentTime>.08&&!a.paused},path.basename(old.source[0].plannedAudio),{timeout:20000});await page.locator('#focus-main-play').click();console.log('PASS original archived P2 MP3 '+e)}
 }
 if(view.versions('LR12').includes('r2')){
   const oldR1=view.resolve('LR12','r1').filter(g=>g.part===2)[16],activeR2=view.resolve('LR12','r2').filter(g=>g.part===2)[16];
   assert.notEqual(oldR1.id,activeR2.id);assert.ok(oldR1.id.includes('r1')&&activeR2.id.includes('r2'));
   await goto('/v201/v700.html?skill=listening&exam=LR12&part=2&mode=questions&group=17&revision=r1');await page.locator('[data-q]').first().waitFor({timeout:45000});assert.equal(await page.locator('[data-q]').first().getAttribute('data-q'),oldR1.questions[0].id);assert.match(await page.locator('main').textContent(),/Bản lưu trữ/);
   await goto('/v201/v700.html?skill=listening&exam=LR12&part=2&mode=check&group=17&line=1&revision=r1');await page.locator('#focus-main-play').waitFor({timeout:45000});await page.locator('#focus-main-play').click();await page.waitForFunction(n=>{let a=document.querySelector('audio');return a?.src.endsWith(n)&&a.currentTime>.08&&!a.paused},oldR1.source[0].plannedAudio,{timeout:20000});await page.locator('#focus-main-play').click();
   console.log('PASS LR12 r1 archived question and actual audio preserved while r2 is current');
 }
 const after=await stored('ec-v201-exam-drill-v1');for(const [k,v] of Object.entries(drill.groups))assert.deepEqual(after.groups[k],v);for(const c of cases)assert.equal(after.groups[c.n.id].correct,c.n.questions.length);console.log('PASS all active replacement groups have new IDs/options and correct explanations, old marked answers retain archived route and old progress');
 for(const e of Object.keys(guided.exams)){
  await goto('/v120/v700.html?tab=exams&exam='+e+'&revision=base');await page.locator('#main .qnav').waitFor({timeout:45000});assert.ok((await page.locator('#main').textContent()).includes('Bản lưu trữ'));const first=cases.filter(c=>c.e===e).at(-1);assert.ok((await page.locator('#main').textContent()).includes(first.old.questions[0].options[first.old.questions[0].correct].en));
 }
 await goto('/v120/v700.html?tab=exams&exam=LR25');await page.locator('#start').waitFor({timeout:45000});await page.locator('#start').click();await page.locator('#main .qnav').waitFor();const g=await stored('english-compass-v120-state-v1');assert.deepEqual(g.exams,guided.exams);assert.equal(g.examRevisions[lr25Current].LR25.bankRevision,lr25Current);assert.deepEqual(g.course,guided.course);assert.deepEqual(g.studio,guided.studio);console.log('PASS guided archived exact old results and new revision attempt isolated; sibling progress retained');
 await goto('/v600/strict.html?exam=LR25');await page.locator('#check').waitFor();await page.locator('#check').click();await page.waitForFunction(()=>!document.querySelector('#start').disabled,{},{timeout:60000});await page.locator('#start').click();await page.locator('#room').waitFor();await page.locator('[data-q]').first().check();await page.locator('#end').click();await page.locator('#review h2').waitFor();assert.deepEqual(await stored('ec-v600-strict-1'),strict);assert.equal((await stored('ec-v600-strict-revisions-1'))[lr25Current].LR25.bankRevision,lr25Current);console.log('PASS strict new LR25 actual audio preflight/start/end stores separate revision attempt untouched archive');
 if(!process.argv.includes('--sparse')||process.argv.includes('--full-revision-preflight'))for(const e of ['LR10','LR12','LR14','LR18'].filter(x=>view.current(x)!=='base')){await goto('/v600/strict.html?exam='+e);await page.locator('#check').waitFor();await page.locator('#check').click();await page.waitForFunction(()=>!document.querySelector('#start').disabled,{},{timeout:60000});assert.match(await page.locator('#status').innerText(),/Đã tìm thấy/);console.log('PASS all revised strict listening MP3 preflight '+e)}
 await goto('/v700/grammar-practice.html');await page.waitForFunction(()=>Number(document.querySelector('#stat-total')?.textContent)>0,{},{timeout:45000});assert.equal(Number(await page.locator('#stat-total').textContent()),new Set(bank.filter(g=>g.exam_type==='LR').map(g=>g.exam)).size*30);
 assert.deepEqual(errors,[]);console.log('PASS active grammar total, zero browser errors');
 const historical=core.window.EC700Revisions.revisions.find(r=>r.exam==='LR25'&&r.id==='r1'),c={n:historical.replacements[0].group},rev=core.ECExam86.parseExam(view.resolve('LR25','r1'),'LR25'),answers=Object.fromEntries(rev.groups.flatMap(g=>g.questions.map(q=>[q.id,q.correct])));assert.ok(Object.hasOwn(answers,c.n.questions[0].id));answers[c.n.questions[0].id]=(c.n.questions[0].correct+1)%4;
 const diag=await browser.newPage({viewport:{width:390,height:844}});await diag.goto(origin+'/v700/index.html#exam',{waitUntil:'domcontentloaded'});const now2=Date.now();await diag.evaluate(({old,answers,now2})=>{localStorage.clear();localStorage.setItem('english-compass-v120-state-v1',JSON.stringify({exams:{LR25:old},examRevisions:{r1:{LR25:{id:'LR25',bankRevision:'r1',start:now2-2000,submitted:now2,answers}}}}))},{old:guided.exams.LR25,answers,now2});
 await diag.goto(origin+'/v600/diagnostics.html',{waitUntil:'domcontentloaded'});await diag.waitForFunction(()=>document.querySelector('#stats')?.textContent.includes('200'),{},{timeout:60000});await diag.locator('#errors .error').first().waitFor();assert.equal(await diag.locator('#errors .error').count(),1,await diag.locator('#stats').innerText());assert.ok((await diag.locator('#errors').textContent()).includes(c.n.questions[0].en));assert.match(await diag.locator('#errors a').first().getAttribute('href'),/revision=r1/);if(lr25Current!=='r1'){
  const latest=core.ECExam86.parseExam(view.resolve('LR25',lr25Current),'LR25'),latestRevision=core.window.EC700Revisions.revisions.find(r=>r.exam==='LR25'&&r.id===lr25Current),latestQ=latestRevision.replacements[0].group.questions[0],latestAnswers=Object.fromEntries(latest.groups.flatMap(g=>g.questions.map(q=>[q.id,q.correct])));assert.ok(Object.hasOwn(latestAnswers,latestQ.id));latestAnswers[latestQ.id]=(latestQ.correct+1)%latestQ.options.length;
  await diag.evaluate(({lr25Current,latestAnswers,now2})=>{const k='english-compass-v120-state-v1',d=JSON.parse(localStorage.getItem(k));d.examRevisions[lr25Current]={LR25:{id:'LR25',bankRevision:lr25Current,start:now2-1000,submitted:now2+1,answers:latestAnswers}};localStorage.setItem(k,JSON.stringify(d));},{lr25Current,latestAnswers,now2});
  await diag.reload({waitUntil:'domcontentloaded'});await diag.locator('#errors .error').first().waitFor({timeout:45000});assert.equal(await diag.locator('#errors .error').count(),1);assert.ok((await diag.locator('#errors').textContent()).includes(latestQ.en));
 }
 await diag.close();console.log('PASS diagnostics uses exact historical r1 IDs and then current completed revision IDs');

 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exit(1)});
