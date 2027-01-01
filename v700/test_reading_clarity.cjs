const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]);const types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error();const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream'});res.end(b)}catch{res.writeHead(404);res.end()}});
(async()=>{
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')).lessons,ctx=vm.createContext({window:{}});
 for(const f of ['v86/exam-v86-core.js','v700/revision-data.js','v700/revision-core.js','v700/quality-reviewed.js','v700/quality-engine.js'])vm.runInContext(await fs.readFile(path.join(root,f),'utf8'),ctx);
 const m=ctx.window.EC700Revisions,v=ctx.ECRevisionBank.build(bank,m),metadata=m.readingClarityRevisions;
 assert.equal(metadata.groups,22);assert.equal(metadata.questions,34);assert.equal(metadata.part5,18);assert.equal(metadata.part6,16);
 const qReport=JSON.parse(await fs.readFile(path.join(root,'v700/quality-report.json'),'utf8'));assert.equal(qReport.optionReasonsCount,10000);assert.equal(qReport.activeReadingClarityRevisions,34);
 const original=new Set(['LR31:r1','LR34:r1','LR36:r1','LR39:r1','LR40:r1','LR43:r1','LR45:r1','LR46:r1','LR47:r1','LR48:r1','LR49:r1','LR25:r2','LR35:r1']);
 const revisions=m.revisions.filter(r=>original.has(r.exam+':'+r.id)),groups=[];assert.equal(revisions.length,13);let checked=0;
 for(const r of revisions){
  assert.ok(v.versions(r.exam).includes(r.id));const older=v.resolve(r.exam,r.parent),now=v.resolve(r.exam,r.id),current=v.resolve(r.exam);
  assert.equal(ctx.ECExam86.parseExam(now,r.exam).total,200);
  assert.deepEqual(older.filter(g=>g.part<=4),now.filter(g=>g.part<=4));
  for(const p of r.replacements){
   const old=older.find(g=>g.id===p.replacesId),g=now.find(g=>g.id===p.group.id);assert.ok(old&&g);assert.deepEqual(current.find(x=>x.id===g.id),g,"Prior clarified group must remain active and identical");
   assert.deepEqual(Array.from(old.questions,q=>q.correct),Array.from(g.questions,q=>q.correct));assert.ok(g.questions.every(q=>q.evidenceVi&&q.options.every(o=>o.why.length>20)));
   if(g.part===6)assert.ok(g.questions.every(q=>g.source.some(s=>s.en.includes(q.evidence))));
   groups.push({r,old,g,num:now.filter(x=>x.part===g.part).findIndex(x=>x.id===g.id)+1});checked+=g.questions.length;
  }
 }
 assert.equal(groups.length,22);assert.equal(checked,34);
 const strictKey='ec-v600-strict-1',revKey='ec-v600-strict-revisions-1';
 const makeOld=(exam,rev)=>{const gs=v.resolve(exam,rev),answers=Object.fromEntries(gs.flatMap(g=>g.questions.map(q=>[q.id,q.correct]))),ex=ctx.ECExam86.parseExam(gs,exam),result=JSON.parse(JSON.stringify(ctx.ECExam86.grade(ex,answers)));assert.equal(result.correct,200);return {id:exam,...(rev==='base'?{}:{bankRevision:rev}),start:1700000000000,submitted:1700000010000,answers,audioCompleted:true,interrupted:false,result}};
 const oldBase={LR46:makeOld('LR46','base')},oldRev={r1:{LR25:makeOld('LR25','r1')}};
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/v700/index.html#exam');await page.locator('#examGrid').waitFor();await page.evaluate(({strictKey,revKey,oldBase,oldRev})=>{localStorage.setItem(strictKey,JSON.stringify(oldBase));localStorage.setItem(revKey,JSON.stringify(oldRev))},{strictKey,revKey,oldBase,oldRev});
  let count=0;
  for(const {r,old,g,num} of groups){
   const url=base+'/v201/v700.html?skill=reading&exam='+r.exam+'&part='+g.part+'&mode=questions&group='+num;
   await page.goto(url);await page.locator('.question').first().waitFor({timeout:45000});assert.equal(await page.locator('.question').count(),g.questions.length);
   assert.equal(await page.locator('.v700-option-reasons').count(),0);assert.equal(await page.locator('.source mark.evidence').count(),0);assert.equal(await page.getByText('Dịch dẫn chứng:',{exact:false}).count(),0);
   for(const q of g.questions){const choice=page.locator('[data-q="'+q.id+'"]');assert.equal(await choice.count(),4);await choice.nth(q.correct).check();count++}
   await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();await page.locator('.answer-note').first().waitFor({timeout:45000});
   assert.equal(await page.locator('.v700-option-reasons').count(),g.questions.length);assert.equal(await page.locator('.v700-option-reasons p').count(),4*g.questions.length);
   for(const [i,q] of g.questions.entries()){
    const rs=await page.locator('.v700-option-reasons').nth(i).locator('p').allTextContents();assert.ok(rs[q.correct].startsWith(String.fromCharCode(65+q.correct)+'. Đúng'));assert.ok(rs.every((t,j)=>t.includes(q.options[j].why)),q.id);
   }
   assert.ok((await page.locator('main').innerText()).includes(g.questions.length+'/'+g.questions.length+' câu đúng'));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   if(g.part===6){assert.equal(await page.getByText('Dịch dẫn chứng:',{exact:false}).count(),g.questions.length);assert.ok(await page.locator('.source mark.evidence').count()>0)}
   await page.goto(url+'&revision='+r.parent);await page.locator('[data-q]').first().waitFor({timeout:45000});assert.equal(await page.locator('[data-q]').first().getAttribute('data-q'),old.questions[0].id);assert.match(await page.locator('main').textContent(),/Bản lưu trữ/);
  }
  assert.equal(count,34);const progress=await page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v201-exam-drill-v1')||'{}'));
  for(const {g,old} of groups){assert.equal(progress.groups[g.id].correct,g.questions.length);assert.equal(progress.groups[g.id].total,g.questions.length);assert.ok(!progress.groups[old.id])}
  for(const [exam,rev] of [['LR46','base'],['LR25','r1']]){
   await page.goto(base+'/v600/strict.html?exam='+exam);await page.locator('[data-revision="'+rev+'"]').waitFor({timeout:45000});await page.locator('[data-revision="'+rev+'"]').click();await page.locator('#review h2').waitFor({timeout:45000});assert.match(await page.locator('#review').innerText(),/Bản lưu trữ/);
   for(const {r,old} of groups.filter(x=>x.r.exam===exam))for(const q of old.questions)assert.ok((await page.locator('#review').textContent()).includes(q.en),q.id);
  }
  assert.deepEqual(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),strictKey),oldBase);assert.deepEqual(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),revKey),oldRev);
  assert.deepEqual(errors,[]);console.log('PASS 34 new Reading questions and full old archives, answer labels/reasons, mobile, both 200/200 strict histories unchanged');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
