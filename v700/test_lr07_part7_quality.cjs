const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]);const types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}catch{res.writeHead(404);res.end()}});
(async()=>{
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')).lessons,ctx=vm.createContext({window:{}});
 for(const f of ['v86/exam-v86-core.js','v700/revision-data.js','v700/revision-core.js','v700/quality-reviewed.js','v700/quality-engine.js'])vm.runInContext(await fs.readFile(path.join(root,f),'utf8'),ctx);
 const m=ctx.window.EC700Revisions,v=ctx.ECRevisionBank.build(bank,m),m7=m.lr07Part7QualityRevisions;assert.equal(m7.questions,12);assert.equal(m7.groups,3);assert.equal(m7.exam,'LR07');
 const revision=m.revisions.find(x=>x.exam==='LR07'&&x.id==='r3');assert.ok(revision);assert.equal(revision.replacements.length,3);assert.equal(revision.parent,'r2');
 const older=v.resolve('LR07','r2'),latest=v.resolve('LR07','r3');assert.deepEqual(older.filter(g=>g.part!==7),latest.filter(g=>g.part!==7));assert.equal(ctx.ECExam86.parseExam(latest,'LR07').total,200);
 const groups=latest.filter(g=>g.part===7),oldGroups=older.filter(g=>g.part===7);assert.equal(groups.flatMap(g=>g.questions).length,54);
 for(const p of revision.replacements){const a=older.find(g=>g.id===p.baseGroupId),b=p.group;assert.equal(a.documentCount,b.documentCount);assert.deepEqual(Array.from(a.questions,q=>q.correct),Array.from(b.questions,q=>q.correct));for(const [i,q] of a.questions.entries()){if(a.id.endsWith("-13")&&i===3){assert.notEqual(q.en,b.questions[i].en);assert.match(b.questions[i].en,/when the first replacements arrive/)}else assert.equal(q.en,b.questions[i].en)}for(const q of b.questions){assert.ok(q.evidenceVi&&q.options.every(o=>o.why?.length>20))}}
 for(const g of groups){for(const q of g.questions){const rich=ctx.window.EC700Quality.view(q);assert.equal(rich.correct,q.correct);assert.ok(rich.evidenceVi);assert.ok(rich.evidence.split('…').every(x=>g.source.some(s=>s.en.includes(x.trim()))));assert.ok(rich.options.every(o=>o.why?.length>15))}}
 const orig=v.resolve('LR07','base'),answers=Object.fromEntries(orig.flatMap(g=>g.questions.map(q=>[q.id,q.correct]))),oldExam=ctx.ECExam86.parseExam(orig,'LR07'),oldRecord={id:'LR07',start:1700000000000,submitted:1700000010000,answers,audioCompleted:true,interrupted:false,result:JSON.parse(JSON.stringify(ctx.ECExam86.grade(oldExam,answers)))};
 assert.equal(oldRecord.result.correct,200);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/v700/index.html#exam');await page.locator('#examGrid').waitFor();await page.evaluate(old=>localStorage.setItem('ec-v600-strict-1',JSON.stringify({LR07:old})),oldRecord);
  let count=0;
  for(const [i,b] of groups.entries()){
   const a=oldGroups[i],url=base+'/v201/v700.html?skill=reading&exam=LR07&part=7&mode=questions&group='+(i+1);
   await page.goto(url);await page.locator('.question').first().waitFor({timeout:45000});assert.equal(await page.locator('.question').count(),b.questions.length);
   assert.equal(await page.locator('.v700-option-reasons').count(),0);assert.equal(await page.locator('.source mark.evidence').count(),0);assert.equal(await page.getByText('Dịch dẫn chứng:',{exact:false}).count(),0);
   for(const q of b.questions){const choice=page.locator('[data-q="'+q.id+'"]');assert.equal(await choice.count(),4);await choice.nth(q.correct).check();count++}
   await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();await page.locator('.answer-note').first().waitFor({timeout:45000});
   assert.equal(await page.locator('.v700-option-reasons').count(),b.questions.length);assert.equal(await page.locator('.v700-option-reasons p').count(),4*b.questions.length);
   assert.equal(await page.getByText('Dịch dẫn chứng:',{exact:false}).count(),b.questions.length);assert.ok(await page.locator('.source mark.evidence').count()>0);
   assert.ok((await page.locator('main').innerText()).includes(b.questions.length+'/'+b.questions.length+' câu đúng'));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   if(a.id!==b.id){await page.goto(url+'&revision=r2');await page.locator('[data-q]').first().waitFor({timeout:45000});assert.equal(await page.locator('[data-q]').first().getAttribute('data-q'),a.questions[0].id);assert.match(await page.locator('main').textContent(),/Bản lưu trữ/);}
  }
  assert.equal(count,54);const progress=await page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v201-exam-drill-v1')||'{}'));
  for(const b of groups){assert.equal(progress.groups[b.id].correct,b.questions.length);assert.equal(progress.groups[b.id].total,b.questions.length)}
  await page.goto(base+'/v600/strict.html?exam=LR07');await page.locator('[data-revision="base"]').waitFor({timeout:45000});await page.locator('[data-revision="base"]').click();await page.locator('#review h2').waitFor({timeout:45000});assert.match(await page.locator('#review').innerText(),/Bản lưu trữ/);
  for(const p of revision.replacements){const a=older.find(g=>g.id===p.baseGroupId);for(const q of a.questions)assert.ok((await page.locator('#review').textContent()).includes(q.en))}
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v600-strict-1'))),{LR07:oldRecord});assert.deepEqual(errors,[]);
  console.log('PASS all 54 LR07 Part 7 answer reasons and exact bilingual evidence, 12 revised questions and originals; old 200/200 strict record preserved');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
