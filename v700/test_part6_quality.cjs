const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]);const types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}catch{res.writeHead(404);res.end()}});
(async()=>{
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')).lessons,ctx=vm.createContext({window:{}});
 for(const f of ['v86/exam-v86-core.js','v700/revision-data.js','v700/revision-core.js','v700/quality-reviewed.js','v700/quality-engine.js'])vm.runInContext(await fs.readFile(path.join(root,f),'utf8'),ctx);
 const m=ctx.window.EC700Revisions,v=ctx.ECRevisionBank.build(bank,m),p6=m.part6QualityRevisions;
 assert.equal(p6.groups,17);assert.equal(p6.questions,68);assert.equal(p6.repairedAmbiguities,19);assert.equal(p6.preservedArchivedQualityRows.length,49);
 // Pin the original 17-group Part 6 release. Later independent
 // cohorts have their own full browser tests; never conflate them here.
 const original=new Set(['LR01:r1','LR06:r1','LR07:r2','LR08:r2','LR09:r2','LR11:r2','LR12:r4','LR13:r2','LR14:r3']);
 const revs=m.revisions.filter(r=>original.has(r.exam+':'+r.id));assert.equal(revs.length,9);assert.ok(revs.every(r=>r.replacements.every(p=>p.group.part===6)));assert.equal(revs.flatMap(r=>r.replacements).length,17);
 const report=JSON.parse(await fs.readFile(path.join(root,'v700/quality-report.json'),'utf8'));assert.equal(report.parts['5'].withOptionReasons,1500);assert.equal(report.parts['6'].withOptionReasons,800);assert.equal(report.historicalReviewedCount,50+(m.readingDeepRevisions?.preservedArchivedQualityRows.length||0)+(m.readingDeepBatchRevisions?.preservedArchivedQualityRows.length||0)+(m.readingFollowupRevisions?.preservedArchivedQualityRows.length||0)+(m.readingP7CompletionRevisions?.preservedArchivedQualityRows.length||0)+(m.readingGrammarCompletionRevisions?.preservedArchivedQualityRows.length||0));
 for(const e of v.allCurrent().filter(g=>g.exam_type==='LR'&&g.part===6)){for(const q of e.questions)assert.ok(ctx.window.EC700Quality.view(q).options.every(o=>o.why?.length>0))}
 for(const r of revs){
  assert.ok(v.versions(r.exam).includes(r.id));assert.deepEqual(v.resolve(r.exam).filter(g=>g.part===6),v.resolve(r.exam,r.id).filter(g=>g.part===6));
  assert.deepEqual(v.resolve(r.exam,r.id).filter(g=>g.part<6),v.resolve(r.exam,r.parent).filter(g=>g.part<6));
  for(const p of r.replacements){
   const old=v.resolve(r.exam,r.parent).find(g=>g.id===p.replacesId),b=p.group;assert.equal(old.part,6);assert.equal(old.questions.length,b.questions.length);assert.equal(b.questions.length,4);
   assert.deepEqual(Array.from(old.questions,q=>q.correct),Array.from(b.questions,q=>q.correct));
   for(const q of b.questions){assert.ok(q.evidenceVi&&q.options.every(o=>o.why?.length>15));assert.ok(q.evidence.split('…').every(f=>b.source.some(s=>s.en.includes(f.trim()))))}
   for(const q of old.questions)if(p6.preservedArchivedQualityRows.includes(q.id))assert.ok(ctx.window.EC700Quality.view(q).options.every(o=>o.why?.length>0));
  }
 }
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  let verified=0;
  for(const r of revs)for(const p of r.replacements){
   const prev=v.resolve(r.exam,r.parent).filter(g=>g.part===6),idx=prev.findIndex(g=>g.id===p.replacesId),old=prev[idx],b=p.group,url=base+'/v201/v700.html?skill=reading&exam='+r.exam+'&part=6&mode=questions&group='+(idx+1);
   await page.goto(url);await page.locator('.question').first().waitFor({timeout:45000});assert.equal(await page.locator('.question').count(),4);assert.equal(await page.locator('.v700-option-reasons').count(),0);
   for(const q of b.questions){const choices=page.locator('[data-q="'+q.id+'"]');assert.equal(await choices.count(),4);await choices.nth(q.correct).check();verified++}
   await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();await page.locator('.answer-note').first().waitFor({timeout:45000});
   assert.equal(await page.locator('.v700-option-reasons').count(),4);assert.equal(await page.locator('.v700-option-reasons p').count(),16);assert.match(await page.locator('main').innerText(),/4\/4 câu đúng/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.goto(url+'&revision='+r.parent);await page.locator('[data-q]').first().waitFor({timeout:45000});assert.equal(await page.locator('[data-q]').first().getAttribute('data-q'),old.questions[0].id);assert.match(await page.locator('main').textContent(),/Bản lưu trữ/);
  }
  assert.equal(verified,68);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v201-exam-drill-v1')||'{}'));for(const r of revs)for(const p of r.replacements)assert.equal(saved.groups[p.group.id].correct,4);
  assert.deepEqual(errors,[]);
  console.log('PASS actual browser all 68 current P6 questions in 17 groups, old archive routes and 800 individual answer explanations');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
