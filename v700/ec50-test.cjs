/* Expansion release QA; requires assembled, fully hydrated site. */
const {chromium}=require('playwright'), assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),vm=require('node:vm');
const root=path.resolve(process.argv[2]),types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp'};
(async()=>{
 let revisionView;let bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')).lessons;
 try{const m={window:{}};vm.runInNewContext(await fs.readFile(path.join(root,'v700/revision-data.js'),'utf8'),m);vm.runInNewContext(await fs.readFile(path.join(root,'v700/revision-core.js'),'utf8'),m);revisionView=m.ECRevisionBank.build(bank,m.window.EC700Revisions);bank=revisionView.allCurrent()}catch(e){if(e.code!=='ENOENT')throw e}
 const sandbox={window:{}};vm.runInNewContext(await fs.readFile(path.join(root,'v700/exam-bank.js'),'utf8'),sandbox);
 const ids=Array.from(sandbox.window.EC700ExamBank.ids);
 assert.deepEqual(ids,Array.from({length:ids.length},(_,i)=>'LR'+String(i+1).padStart(2,'0')));assert.ok(ids.length>=25&&ids.length<=50);
 const core={};vm.runInNewContext(await fs.readFile(path.join(root,'v86/exam-v86-core.js'),'utf8'),core);vm.runInNewContext(await fs.readFile(path.join(root,'v600/strict-core.js'),'utf8'),core);
 const expected={1:6,2:25,3:39,4:30,5:30,6:16,7:54};
 const requested=process.env.EC50_TEST_EXAM||ids.at(-1);assert.ok(ids.includes(requested),'Requested test exam is not released: '+requested);
 for(const id of ids){
  const x=core.ECExam86.parseExam(bank,id);
  assert.equal(x.total,200);assert.equal(x.groups.length,103);for(const p of Object.keys(expected))assert.equal(x.counts[p],expected[p]);
  const keys=Object.fromEntries(x.groups.flatMap(g=>g.questions.map(q=>[q.id,q.correct])));assert.equal(core.ECExam86.grade(x,keys).correct,200);
  if(Number(id.slice(2))>=25||id===requested){for(const c of core.ECStrict600.audioPlan(x).flatMap(g=>g.clips)){assert.ok(c.file);const p=path.join(root,'v86',c.file);assert.ok((await fs.stat(p)).size>500)}for(const g of x.groups.filter(g=>g.part===1))assert.ok((await fs.stat(path.join(root,'v86',g.image))).size>500)}
 }
 console.log('Core parser/grader: all '+ids.length+' exams, correct totals, expansion and explicitly requested strict MP3 and photos exist');
 const server=http.createServer(async(req,res)=>{try{
  const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error();
  const b=await fs.readFile(p),headers={'Content-Type':types[path.extname(p)]||'application/octet-stream','Accept-Ranges':'bytes'};
  const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  if(range){const start=Number(range[1]),end=Math.min(b.length-1,range[2]?Number(range[2]):b.length-1);if(start>end){res.writeHead(416);res.end();return}res.writeHead(206,{...headers,'Content-Range':'bytes '+start+'-'+end+'/'+b.length,'Content-Length':end-start+1});res.end(req.method==='HEAD'?undefined:b.subarray(start,end+1))}
  else{res.writeHead(200,{...headers,'Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}
 }catch{res.writeHead(404);res.end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required']});
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
  const id=requested,go=async(p)=>page.goto(base+p),fit=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
  const selectedExam=core.ECExam86.parseExam(bank,id),firstPart2=selectedExam.groups.find(g=>g.part===2),firstSource=firstPart2.source[0],focusFile=firstSource.plannedAudio||firstSource.audio,strictFile=core.ECStrict600.audioPlan(selectedExam)[0].clips[0].file;
  assert.ok(focusFile&&strictFile);assert.ok((await fs.stat(path.join(root,'v86',focusFile))).size>500);assert.ok((await fs.stat(path.join(root,'v86',strictFile))).size>500);
  await go('/v700/index.html#listening');await page.locator('#practiceExam').waitFor();assert.deepEqual(await page.locator('#practiceExam option').allTextContents(),ids);
  await page.locator('#practiceExam').selectOption(id);await page.locator('#practicePart').selectOption('2');await page.locator('#practiceMode').selectOption('dictation');assert.match(await page.locator('#practiceOpen').getAttribute('href'),new RegExp('exam='+id+'&part=2&mode=dictation'));assert.ok(await fit());
  await page.locator('#practiceOpen').click();await page.locator('[data-blank]').first().waitFor({timeout:45000});assert.ok(await fit());assert.match(await page.getByRole('link',{name:'← Thư viện'}).getAttribute('href'),new RegExp('listening-library.html\\?part=2&mode=dictation&q='+id));await page.locator('[data-blank]').first().click();assert.equal(await page.locator('[data-blank]').first().inputValue(),'');await page.getByRole('button',{name:'Nghe full',exact:true}).click();
  // Real browser playback (not TTS fallback), from actual newly released MP3.
  await page.locator('#focus-main-play').click();await page.waitForFunction(file=>{const a=document.querySelector('audio');return a?.currentTime>0.1&&a.readyState>=2&&decodeURIComponent(new URL(a.currentSrc||a.src).pathname)===decodeURIComponent(new URL('/v86/'+file,location.origin).pathname)},focusFile,{timeout:20000});await page.locator('#focus-main-play').click();
  for(const part of [1,3,4]){await go('/v201/v700.html?skill=listening&exam='+id+'&part='+part+'&mode=questions&group=1');await page.getByRole('heading',{name:id+' · Part '+part}).waitFor({timeout:45000});assert.ok(await page.locator('[data-q]').count()>0);if(part===1){const photo=page.locator('main img').first();await photo.waitFor();assert.ok(await photo.evaluate(x=>x.complete&&x.naturalWidth>0))}}
  // New expansion source timing: exact cue belongs to actual decoded source.
  const cueText=await fs.readFile(path.join(root,'v700/sentence-cues.js'),'utf8');const cueData=JSON.parse(cueText.trim().replace(/^window\.EC700SentenceCues=/,'').replace(/;$/,''));
  const currentById=new Map(bank.filter(g=>g.exam===id).map(g=>[g.id,g]));
  const chosen=Object.values(cueData).find(c=>c.exam===id&&c.cues.length>1&&currentById.get(c.group)?.source.some(x=>x.id===c.sourceId));
  assert.ok(chosen,'New exam must have at least one verified split recording');
  const partGroups=bank.filter(g=>g.exam===id&&g.part===chosen.part),gi=partGroups.findIndex(g=>g.id===chosen.group),li=partGroups[gi].source.findIndex(x=>x.id===chosen.sourceId);
  assert.ok(gi>=0&&li>=0);
  await go('/v201/v700.html?skill=listening&exam='+id+'&part='+chosen.part+'&mode=check&group='+(gi+1)+'&line='+(li+1)+'&segment=sentence&cue=2');
  await page.locator('#cue-on').waitFor({timeout:45000});assert.ok(await page.locator('[data-cue-index]').count()>=2);
  await page.locator('#focus-main-play').click();await page.waitForFunction(mid=>{let a=document.querySelector('audio');return a&&!a.paused&&a.currentTime>=mid-.05},chosen.cues[1].start,{timeout:20000});await page.locator('#focus-main-play').click();
  for(const part of [5,6,7]){await go('/v201/v700.html?skill=reading&exam='+id+'&part='+part+'&mode=questions&group=1');await page.getByRole('heading',{name:id+' · Part '+part}).waitFor({timeout:45000});assert.ok(await page.locator('[data-q]').count()>0);assert.ok(await fit())}
  await go('/v700/index.html#exam');await page.locator('#examQuery').waitFor();assert.equal(await page.locator('.exam-card').count(),ids.length);await page.locator('#examQuery').fill(id);assert.equal(await page.locator('.exam-card h3').innerText(),id);
  // The guided all-exam view receives the selected latest ID.
  await page.locator('.exam-card .primary').click();await page.waitForFunction(i=>document.querySelector('main')?.innerText.includes(i),id,{timeout:45000});assert.ok((await page.url()).includes('exam='+id));
  // Old results are preserved while opening a new strict exam.
  await go('/v600/strict.html?exam='+id);await page.waitForFunction(i=>document.querySelector('#exam').value===i,id,{timeout:45000});
  assert.deepEqual(await page.locator('#exam option').allTextContents(),ids);
  const legacy={LR24:{id:'LR24',submitted:123,audioCompleted:true,result:{correct:173}}};
  for(const prior of ids.slice(24).filter(x=>x!==id))legacy[prior]={id:prior,submitted:124,audioCompleted:true,result:{correct:178}};
  if(Number(id.slice(2))<25&&revisionView?.current(id)!=='base')legacy[id]={id,submitted:125,audioCompleted:true,result:{correct:171}};
  await page.evaluate(v=>localStorage.setItem('ec-v600-strict-1',JSON.stringify(v)),legacy);
  await page.locator('#check').click();await page.waitForFunction(()=>!document.querySelector('#start').disabled,{},{timeout:60000});assert.match(await page.locator('#status').innerText(),/Đã tìm thấy/);
  await page.locator('#start').click();await page.locator('#room').waitFor();assert.equal(await page.locator('#phase').innerText(),'Listening');assert.equal(await page.locator('#answered').innerText(),'0/200 đã trả lời');
  await page.waitForFunction(file=>{let a=document.querySelector('audio');return a&&a.currentTime>.1&&a.readyState>=2&&decodeURIComponent(new URL(a.currentSrc||a.src).pathname)===decodeURIComponent(new URL('/v86/'+file,location.origin).pathname)},strictFile,{timeout:20000});
  await page.locator('[data-q]').first().check();assert.equal(await page.locator('#answered').innerText(),'1/200 đã trả lời');
  await page.locator('#end').click();await page.getByRole('heading',{name:'Kết quả '+id}).waitFor();assert.match(await page.locator('#review').innerText(),/chưa hoàn thành đúng quy trình/);
  const records=await page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v600-strict-1')));
  for(const k of Object.keys(legacy))assert.deepEqual(records[k],legacy[k]);
  const rev=revisionView?.current(id)||'base';let result=records[id];
  if(rev!=='base'){
   assert.deepEqual(records[id],legacy[id],'new revision must not overwrite archived strict result');
   const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v600-strict-revisions-1')||'{}'));result=stored[rev]?.[id];assert.equal(result.bankRevision,rev);
  }
  assert.equal(result.interrupted,true);assert.equal(Object.keys(result.answers).length,1);
  await page.setViewportSize({width:1366,height:900});await go('/v700/index.html#exam');await page.locator('#examGrid').waitFor();assert.ok(await fit());assert.equal(await page.locator('.exam-card').count(),ids.length);
  assert.deepEqual(errors,[]);console.log('PASS released exam UI '+id+': hub/picker, Part 1–7, real photo and MP3, strict MP3 checks/playback, guided exam, all other exam results preserved, mobile and desktop.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exit(1)});
