const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]);const types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png'};
const server=http.createServer(async(req,res)=>{try{if(req.url==='/pilot-test'){res.writeHead(200,{'Content-Type':'text/html'});res.end('<!doctype html><title>Local audio verification</title>');return}const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p),h={'Content-Type':types[path.extname(p)]||'application/octet-stream','Accept-Ranges':'bytes'};const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);if(range){const a=+range[1],z=range[2]?Math.min(+range[2],b.length-1):b.length-1;res.writeHead(206,{...h,'Content-Range':`bytes ${a}-${z}/${b.length}`,'Content-Length':z-a+1});res.end(req.method==='HEAD'?undefined:b.subarray(a,z+1))}else{res.writeHead(200,{...h,'Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}}catch{res.writeHead(404);res.end()}});
(async()=>{
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')).lessons,context=vm.createContext({window:{}});
 for(const file of ['v86/exam-v86-core.js','v700/revision-data.js','v700/revision-core.js'])vm.runInContext(await fs.readFile(path.join(root,file),'utf8'),context);
 const m=context.window.EC700Revisions,view=context.ECRevisionBank.build(bank,m);assert.ok(m.qualityAudioRevisions);assert.equal(m.qualityAudioRevisions.newAudioCount,108);
 const v12=view.resolve('LR12','r2').filter(g=>g.part===2);assert.equal(v12.length,25);assert.ok(v12.every(g=>g.id.startsWith('v700-repair-r2-lr12-')));
 for(const [exam,rev] of [['LR10','r1'],['LR12','r2'],['LR14','r1']]){
 assert.ok(view.versions(exam).includes(rev));assert.deepEqual(view.resolve(exam).filter(g=>g.part===2),view.resolve(exam,rev).filter(g=>g.part===2));
 }
 const old12=view.resolve('LR12','r1').filter(g=>g.part===2);const base12=view.resolve('LR12','base').filter(g=>g.part===2);assert.equal(old12.filter((g,i)=>g.id!==base12[i].id).length,1);assert.ok(v12.every((g,i)=>g.id!==old12[i].id&&g.questions[0].correct===base12[i].questions[0].correct));
 const clips=m.revisions.filter(v=>[['LR10','r1'],['LR12','r2'],['LR14','r1']].some(([exam,rev])=>v.exam===exam&&v.id===rev)).flatMap(v=>v.replacements.filter(p=>p.group.part===2).flatMap(p=>p.group.source.map(s=>s.plannedAudio)));assert.equal(clips.length,108);assert.equal(new Set(clips).size,108);
 const report=JSON.parse(await fs.readFile(path.join(root,'v700/quality-listening-report.json'),'utf8'));assert.equal(report.groups,27);assert.equal(report.audioClips,108);assert.equal(report.fullTimingVerified,true);for(const x of Object.values(report.strictTiming))assert.ok(x.scheduledSeconds<2700&&x.actualFiles>200);
 assert.ok(view.allCurrent().filter(g=>g.exam_type==='LR').length===5150);
 console.log('PASS new LR12 r2 and LR10/LR14 active revisions, previous base/r1 untouched, full actual 45-minute timing proof');
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'/pilot-test');
  // Decode every actual file using Chromium's audio decoder; no placeholder media.
  const verified=await page.evaluate(async paths=>{const ctx=new AudioContext(),out=[];try{for(let i=0;i<paths.length;i+=6){const group=await Promise.all(paths.slice(i,i+6).map(async p=>{const r=await fetch('/v86/'+p);if(!r.ok)throw Error(p+' HTTP '+r.status);const b=await ctx.decodeAudioData(await r.arrayBuffer());let peak=0;const a=b.getChannelData(0);for(let n=0;n<a.length;n+=8)peak=Math.max(peak,Math.abs(a[n]));if(b.duration<.45||peak<.02)throw Error('Invalid audio '+p);return {p,duration:b.duration}}));out.push(...group)}return out}finally{await ctx.close()}},clips);
  assert.equal(verified.length,108);assert.ok(verified.every(x=>x.duration>0.45));console.log('PASS Chromium fetched and decoded all 108 revised MP3 clips');
  for(const [exam,num,revision] of [['LR10',4,'r1'],['LR12',1,'r2'],['LR14',11,'r1']]){
   const expected=view.resolve(exam,revision).filter(g=>g.part===2)[num-1];
   await page.goto(base+'/v201/v700.html?skill=listening&exam='+exam+'&part=2&mode=questions&group='+num);await page.locator('[data-q]').first().waitFor({timeout:45000});assert.equal(await page.locator('[data-q]').first().getAttribute('data-q'),expected.questions[0].id);assert.equal(await page.locator('.answer-note').count(),0);await page.locator('[data-q]').nth(expected.questions[0].correct).check();await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();await page.locator('.answer-note').waitFor({timeout:45000});assert.ok((await page.locator('.answer-note').innerText()).includes(expected.questions[0].why));assert.equal(await page.locator('.v700-option-reasons p').count(),3);
   await page.goto(base+'/v201/v700.html?skill=listening&exam='+exam+'&part=2&mode=check&group='+num+'&line=1');await page.locator('#focus-main-play').waitFor({timeout:45000});await page.locator('#focus-main-play').click();await page.waitForFunction(p=>{let a=document.querySelector('audio');return a?.src.endsWith(p)&&a.currentTime>.08&&!a.paused},expected.source[0].plannedAudio,{timeout:20000});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   console.log('PASS current revised source and answer explanation via actual user route',exam,revision);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
