const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]);const types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png'};
const server=http.createServer(async(req,res)=>{try{if(req.url==='/pilot-test'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>Local audio verification</title>');return}const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p),h={'Content-Type':types[path.extname(p)]||'application/octet-stream','Accept-Ranges':'bytes'};const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);if(range){const a=+range[1],z=range[2]?Math.min(+range[2],b.length-1):b.length-1;res.writeHead(206,{...h,'Content-Range':`bytes ${a}-${z}/${b.length}`,'Content-Length':z-a+1});res.end(req.method==='HEAD'?undefined:b.subarray(a,z+1))}else{res.writeHead(200,{...h,'Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}}catch{res.writeHead(404);res.end()}});
(async()=>{
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')).lessons,context=vm.createContext({window:{}});
 for(const file of ['v86/exam-v86-core.js','v700/revision-data.js','v700/revision-core.js'])vm.runInContext(await fs.readFile(path.join(root,file),'utf8'),context);
 const m=context.window.EC700Revisions,view=context.ECRevisionBank.build(bank,m),rev=m.revisions.find(x=>x.exam==='LR06'&&x.id==='r2');
 assert.ok(rev);assert.equal(m.part2LR06QualityRevisions.newGroups,25);assert.equal(m.part2LR06QualityRevisions.newAudioCount,100);
 assert.ok(view.versions('LR06').includes('r2'));assert.deepEqual(view.resolve('LR06').filter(g=>g.part===2),view.resolve('LR06','r2').filter(g=>g.part===2));const archived=view.resolve('LR06','r1'),active=view.resolve('LR06','r2'),old=archived.filter(g=>g.part===2),now=active.filter(g=>g.part===2);
 assert.equal(now.length,25);assert.deepEqual(archived.filter(g=>g.part!==2),active.filter(g=>g.part!==2));
 assert.ok(now.every((g,i)=>g.id!==old[i].id&&g.questions[0].correct===old[i].questions[0].correct));
 const clips=rev.replacements.flatMap(p=>p.group.source.map(s=>s.plannedAudio));assert.equal(clips.length,100);assert.equal(new Set(clips).size,100);
 const report=JSON.parse(await fs.readFile(path.join(root,'v700/quality-lr06-part2-report.json'),'utf8'));assert.equal(report.groups,25);assert.equal(report.audioClips,100);assert.equal(report.fullTimingVerified,true);assert.equal(report.strictTiming.LR06.actualFiles,251);assert.ok(report.strictTiming.LR06.scheduledSeconds<2700);
 assert.equal(context.ECExam86.parseExam(active,'LR06').total,200);assert.equal(context.ECExam86.parseExam(archived,'LR06').total,200);
 assert.ok(view.allCurrent().filter(g=>g.exam_type==='LR').length===5150);
 console.log('PASS LR06 r2 active, historical r1 still exact and all unchanged parts retained, full 45-minute timing');
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'/pilot-test');
  // Decode every actual file using Chromium's audio decoder; no placeholder media.
  const verified=await page.evaluate(async paths=>{const ctx=new AudioContext(),out=[];try{for(let i=0;i<paths.length;i+=6){const group=await Promise.all(paths.slice(i,i+6).map(async p=>{const r=await fetch('/v86/'+p);if(!r.ok)throw Error(p+' HTTP '+r.status);const b=await ctx.decodeAudioData(await r.arrayBuffer());let peak=0;const a=b.getChannelData(0);for(let n=0;n<a.length;n+=8)peak=Math.max(peak,Math.abs(a[n]));if(b.duration<.45||peak<.02)throw Error('Invalid audio '+p);return {p,duration:b.duration}}));out.push(...group)}return out}finally{await ctx.close()}},clips);
  assert.equal(verified.length,100);assert.ok(verified.every(x=>x.duration>0.45));console.log('PASS Chromium fetched and decoded all 100 revised MP3 clips');
  for(const [i,expected] of now.entries()){
   const num=i+1,url=base+'/v201/v700.html?skill=listening&exam=LR06&part=2&mode=questions&group='+num;
   await page.goto(url);await page.locator('[data-q]').first().waitFor({timeout:45000});assert.equal(await page.locator('[data-q]').first().getAttribute('data-q'),expected.questions[0].id);assert.equal(await page.locator('.answer-note').count(),0);await page.locator('[data-q]').nth(expected.questions[0].correct).check();await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();await page.locator('.answer-note').waitFor({timeout:45000});assert.ok((await page.locator('.answer-note').innerText()).includes(expected.questions[0].why));assert.equal(await page.locator('.v700-option-reasons p').count(),3);assert.match(await page.locator('main').innerText(),/1\/1 câu đúng/);
   await page.goto(url+'&revision=r1');await page.locator('[data-q]').first().waitFor({timeout:45000});assert.equal(await page.locator('[data-q]').first().getAttribute('data-q'),old[i].questions[0].id);assert.match(await page.locator('main').textContent(),/Bản lưu trữ/);
   if([1,13,16,25].includes(num)){
     await page.goto(base+'/v201/v700.html?skill=listening&exam=LR06&part=2&mode=check&group='+num+'&line=1');await page.locator('#focus-main-play').waitFor({timeout:45000});await page.locator('#focus-main-play').click();await page.waitForFunction(p=>{let a=document.querySelector('audio');return a?.src.endsWith(p)&&a.currentTime>.08&&!a.paused},expected.source[0].plannedAudio,{timeout:20000});
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }
  }
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v201-exam-drill-v1')||'{}'));
  for(const g of now)assert.equal(saved.groups[g.id].correct,1);
  console.log('PASS actual browser answers/reasons all 25, all historical groups, 4 real playback routes and mobile viewport');
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
