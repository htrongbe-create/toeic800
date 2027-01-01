const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto'),http=require('node:http'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]);const types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.png':'image/png','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}catch{res.writeHead(404);res.end()}});
(async()=>{
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')).lessons,ctx=vm.createContext({window:{}});
 for(const f of ['v700/revision-data.js','v700/revision-core.js','v700/quality-reviewed.js','v700/quality-engine.js'])vm.runInContext(await fs.readFile(path.join(root,f),'utf8'),ctx);
 const view=ctx.ECRevisionBank.build(bank,ctx.window.EC700Revisions),qRows=ctx.window.EC700QualityRows,active=view.allCurrent().filter(g=>g.exam_type==='LR');
 const p2=active.filter(g=>g.part===2&&['LR07','LR08','LR09','LR10','LR11','LR13','LR14'].includes(g.exam)&&g.questions.every(q=>Object.hasOwn(qRows,q.id)));
 assert.equal(p2.length,173);const groups=active.filter(g=>[1,3,4].includes(g.part)||p2.includes(g));
 assert.equal(groups.flatMap(g=>g.questions).length,3923);let evidenceCount=0,images=0;
 for(const g of groups){
  for(const q of g.questions){assert.ok(qRows[q.id]);const n=ctx.window.EC700Quality.view(q);assert.ok(n.options.every(o=>o.why?.length>15));assert.equal(n.correct,q.correct);
   if(g.part>=3){assert.ok(n.evidenceVi&&n.evidence.split('…').every(p=>g.source.some(s=>s.en.includes(p.trim()))));evidenceCount++}
  }
  if(g.part===1){const img=path.resolve(root,'v86',g.image);assert.ok(img.startsWith(root+path.sep));assert.ok((await fs.stat(img)).size>1000);images++}
 }
 assert.equal(evidenceCount,3450);assert.equal(images,300);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({headless:true,executablePath:process.env.EC_CHROMIUM_PATH||undefined});const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  let reviewed=0;
  for(const g of groups){
   const i=view.resolve(g.exam).filter(x=>x.part===g.part).findIndex(x=>x.id===g.id)+1;
   await page.goto(base+'/v201/v700.html?skill=listening&exam='+g.exam+'&part='+g.part+'&mode=questions&group='+i);
   await page.locator('[data-q]').first().waitFor({timeout:45000});
   assert.equal(await page.locator('.v700-option-reasons').count(),0);
   assert.equal(await page.locator('.source mark.evidence').count(),0);assert.equal(await page.getByText('Dịch dẫn chứng:',{exact:false}).count(),0);
   if(g.part===2){assert.match(await page.locator('.question h3').innerText(),/Nghe và chọn đáp án đúng/);assert.deepEqual((await page.locator('.question label.choice').allTextContents()).map(x=>x.trim()),['A.','B.','C.']);assert.equal(await page.locator('.v700-translation').count(),0);}
   if(g.image){const img=page.locator('main img').first();await img.waitFor();assert.ok(await img.evaluate(e=>e.complete&&e.naturalWidth>0))}
   for(const q of g.questions){await page.locator('[data-q="'+q.id+'"]').nth(q.correct).check();reviewed++}
   await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();await page.locator('.answer-note').first().waitFor({timeout:45000});
   assert.equal(await page.locator('.v700-option-reasons').count(),g.questions.length);assert.equal(await page.locator('.v700-option-reasons p').count(),(g.part===2?3:4)*g.questions.length);
   const rendered=await page.locator('.v700-option-reasons p').allTextContents();assert.ok(rendered.every(t=>!/(Đúng:\s*Đúng:|Sai:\s*Sai:)/i.test(t)),g.id);if(g.part===2){const q=g.questions[0],rich=ctx.window.EC700Quality.view(q);assert.ok(rendered[q.correct].startsWith(String.fromCharCode(65+q.correct)+'. Đúng'));assert.ok(rendered.every((t,i)=>t.includes(String(rich.options[i].why).replace(i===q.correct?/^\s*Đúng:\s*/i:/^\s*Sai:\s*/i,''))),q.id);assert.match(await page.locator('main').innerText(),/1\/1 câu đúng/);}
   if(g.part>=3){assert.equal(await page.getByText('Dịch dẫn chứng:',{exact:false}).count(),g.questions.length);assert.ok(await page.locator('.source mark.evidence').count()>0,'Missing exact highlighted quote '+g.id)}
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  assert.equal(reviewed,3923);
  for(const exam of ['LR07','LR08','LR09','LR10','LR11','LR13','LR14']){
   const g=p2.find(x=>x.exam===exam),i=view.resolve(exam).filter(x=>x.part===2).findIndex(x=>x.id===g.id)+1;
   await page.goto(base+'/v201/v700.html?skill=listening&exam='+exam+'&part=2&mode=check&group='+i+'&line=1');
   await page.locator('#focus-main-play').waitFor({timeout:45000});
   const clipData=await page.evaluate(async paths=>{const ctx=new AudioContext();try{return await Promise.all(paths.map(async p=>{const u=new URL(p,location.origin+'/v86/'),r=await fetch(u);if(!r.ok)throw Error('Missing audio '+u);const b=await ctx.decodeAudioData(await r.arrayBuffer());const a=b.getChannelData(0);let peak=0;for(let k=0;k<a.length;k+=8)peak=Math.max(peak,Math.abs(a[k]));return {duration:b.duration,peak}}))}finally{await ctx.close()}},g.source.map(s=>s.plannedAudio));assert.equal(clipData.length,4);assert.ok(clipData.every(x=>x.duration>.2&&x.peak>.001));
   await page.locator('#focus-main-play').click();
   await page.waitForFunction(p=>{const a=document.querySelector('audio');return a?.src.endsWith(p)&&a.currentTime>.08&&!a.paused},g.source[0].plannedAudio.split('/').pop(),{timeout:20000});
  }
  assert.deepEqual(errors,[]);console.log('PASS 3923 actual Listening answers incl all 173 new P2, 300 photos, 3450 bilingual quotations, 28 actual P2 audio decodes and seven prompt playback routes, no answer leak on mobile');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
