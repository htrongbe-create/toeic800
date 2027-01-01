const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]);const types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}catch{res.writeHead(404);res.end()}});
(async()=>{
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')).lessons,ctx=vm.createContext({window:{}});
 for(const f of ['v86/exam-v86-core.js','v700/revision-data.js','v700/revision-core.js'])vm.runInContext(await fs.readFile(path.join(root,f),'utf8'),ctx);
 const m=ctx.window.EC700Revisions,v=ctx.ECRevisionBank.build(bank,m),m7=m.part7QualityRevisions;assert.equal(m7.questions,25);assert.equal(m7.groups,5);assert.equal(m7.exam,'LR50');
 const revision=m.revisions.find(x=>x.exam==='LR50'&&x.id==='r1');assert.ok(revision);assert.equal(revision.replacements.length,5);
 const older=v.resolve('LR50','base'),latest=v.resolve('LR50');assert.deepEqual(older.filter(g=>g.part<5),latest.filter(g=>g.part<5));
 assert.equal(ctx.ECExam86.parseExam(latest,'LR50').total,200);
 for(const p of revision.replacements){
  const a=older.find(g=>g.id===p.baseGroupId),b=p.group;assert.equal(a.part,7);assert.equal(a.documentCount,b.documentCount);assert.equal(b.questions.length,5);
  assert.deepEqual(Array.from(a.questions,q=>q.correct),Array.from(b.questions,q=>q.correct));
  for(const q of b.questions){assert.ok(q.evidenceVi);assert.ok(q.evidence.split('…').every(x=>b.source.some(s=>s.en.includes(x.trim()))));assert.ok(q.options.every(o=>o.why?.length>20));assert.ok(v.archivedIdentity(a.questions[0].id))}
 }
 const oldAnswers=Object.fromEntries(older.flatMap(g=>g.questions.map(q=>[q.id,q.correct])));
 const oldExam=ctx.ECExam86.parseExam(older,'LR50'),oldRecord={id:'LR50',start:1700000000000,submitted:1700000010000,answers:oldAnswers,audioCompleted:true,interrupted:false,result:JSON.parse(JSON.stringify(ctx.ECExam86.grade(oldExam,oldAnswers)))};
 assert.equal(oldRecord.result.correct,200);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/v700/index.html#exam');await page.locator('#examGrid').waitFor();await page.evaluate(old=>localStorage.setItem('ec-v600-strict-1',JSON.stringify({LR50:old})),oldRecord);
  for(const p of revision.replacements){
   const group=older.filter(g=>g.part===7).findIndex(x=>x.id===p.baseGroupId)+1,a=older.find(g=>g.id===p.baseGroupId),b=p.group,url=base+'/v201/v700.html?skill=reading&exam=LR50&part=7&mode=questions&group='+group;
   await page.goto(url);await page.locator('.question').first().waitFor({timeout:45000});assert.equal(await page.locator('.question').count(),5);
   assert.equal(await page.locator('.v700-option-reasons').count(),0);assert.equal(await page.locator('.source mark.evidence').count(),0);
   for(const q of b.questions){const choice=page.locator('[data-q="'+q.id+'"]');assert.equal(await choice.count(),4);await choice.nth(q.correct).check()}
   await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();await page.locator('.answer-note').first().waitFor({timeout:45000});
   assert.equal(await page.locator('.v700-option-reasons').count(),5);assert.equal(await page.locator('.v700-option-reasons p').count(),20);
   assert.equal(await page.getByText('Dịch dẫn chứng:',{exact:false}).count(),5);assert.ok(await page.locator('.source mark.evidence').count()>0);
   assert.match(await page.locator('main').innerText(),/5\/5 câu đúng/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.goto(url+'&revision=base');await page.locator('[data-q]').first().waitFor({timeout:45000});
   assert.equal(await page.locator('[data-q]').first().getAttribute('data-q'),a.questions[0].id);assert.match(await page.locator('main').textContent(),/Bản lưu trữ/);
  }
  const progress=await page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v201-exam-drill-v1')||'{}'));
  for(const p of revision.replacements){assert.equal(progress.groups[p.group.id].correct,5);assert.equal(progress.groups[p.group.id].total,5)}
  await page.goto(base+'/v600/strict.html?exam=LR50');await page.locator('[data-revision="base"]').waitFor({timeout:45000});await page.locator('[data-revision="base"]').click();await page.locator('#review h2').waitFor({timeout:45000});assert.match(await page.locator('#review').innerText(),/Bản lưu trữ/);
  for(const p of revision.replacements){const a=older.find(g=>g.id===p.baseGroupId);for(const q of a.questions)assert.ok((await page.locator('#review').textContent()).includes(q.en))}
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v600-strict-1'))),{LR50:oldRecord});assert.deepEqual(errors,[]);
  console.log('PASS all 25 new LR50 questions in actual browser, 100 option reasons and bilingual evidence, old full strict result and 25 original questions retained');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
