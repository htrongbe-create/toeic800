const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error();const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}catch{res.writeHead(404);res.end()}});
const files=["LR15-p5","LR15-p6","LR16-p5","LR16-p6","LR17-p5","LR17-p6","LR18-p5","LR18-p6","LR19-p5","LR19-p6","LR20-p5","LR20-p6","LR21-p5","LR21-p6","LR22-p5","LR22-p6","LR23-p5","LR23-p6","LR24-p5","LR24-p6","LR25-p5","LR25-p6","LR26-p5","LR26-p6","LR27-p5","LR27-p6","LR28-p5","LR28-p6","LR29-p5","LR29-p6","LR30-p5","LR30-p6","LR31-p5","LR31-p6","LR32-p5","LR32-p6"];
const label=(text,correct)=>String(text).replace(correct?/^\s*Đúng:\s*/i:/^\s*Sai:\s*/i,'');
(async()=>{
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')).lessons,ctx=vm.createContext({window:{}});
 for(const f of ['v86/exam-v86-core.js','v700/revision-data.js','v700/revision-core.js','v700/part2-option-reasons.js','v700/quality-reviewed.js','v700/quality-engine.js'])vm.runInContext(await fs.readFile(path.join(root,f),'utf8'),ctx);
 const m=ctx.window.EC700Revisions,v=ctx.ECRevisionBank.build(bank,m),meta=m.readingGrammarCompletionRevisions,rich=q=>ctx.window.EC700Quality.view(q);
 assert.equal(meta.groups,26);assert.equal(meta.questions,44);assert.equal(meta.part5,20);assert.equal(meta.part6,24);assert.equal(meta.part7,0);assert.equal(meta.preservedArchivedQualityRows.length,44);
 const report=JSON.parse(await fs.readFile(path.join(root,'v700/quality-report.json'),'utf8'));assert.equal(report.optionReasonsCount,10000);assert.equal(report.newlyReviewedCount,8939);assert.equal(report.historicalReviewedCount,147);assert.equal(report.activeReadingGrammarCompletionRevisions,44);assert.equal(report.parts[5].newlyReviewed,1424);assert.equal(report.parts[6].newlyReviewed,680);
 const sources=new Map();for(const name of files){const d=JSON.parse(await fs.readFile(path.join(__dirname,'quality',name+'.json'),'utf8'));assert.equal(d.reviewed,Object.keys(d.rows).length);for(const [id,r] of Object.entries(d.rows)){assert.ok(!sources.has(id));sources.set(id,r)}}assert.equal(sources.size,814);
 const originalRevs=new Set(['LR15:r1','LR16:r1','LR17:r1','LR18:r2','LR19:r1','LR21:r1','LR22:r2','LR23:r3','LR24:r3','LR25:r3']),revs=m.revisions.filter(r=>originalRevs.has(r.exam+':'+r.id));assert.equal(revs.length,10);
 const replacements=new Map();for(const r of revs)for(const p of r.replacements){assert.ok(!replacements.has(p.baseGroupId));replacements.set(p.baseGroupId,{r,p})}assert.equal(replacements.size,26);
 const cohort=[];let counted=0,archived=0;
 for(const g of bank){if(!g.questions?.some(q=>sources.has(q.id)))continue;assert.ok(g.questions.every(q=>sources.has(q.id)));const rp=replacements.get(g.id);
   const current=v.resolve(g.exam).filter(x=>x.part===g.part),actual=rp?current.find(x=>x.id===rp.p.group.id):current.find(x=>x.id===g.id);assert.ok(actual,g.id);assert.equal(actual.questions.length,g.questions.length);
   for(const [i,q] of g.questions.entries()){
     const row=sources.get(q.id),orig=rich(q);assert.equal(orig.correct,q.correct);assert.equal(orig.why,row.why);assert.deepEqual(Array.from(orig.options,o=>o.why),row.reasons);assert.equal(actual.questions[i].correct,q.correct);counted++;
     if(g.part===6){assert.equal(orig.evidence,row.evidence);assert.equal(orig.evidenceVi,row.evidenceVi);assert.ok(orig.evidenceVi);assert.ok(orig.evidence.split('…').every(f=>g.source.some(s=>s.en.includes(f.trim()))));}
     if(rp){assert.ok(meta.preservedArchivedQualityRows.includes(q.id));assert.ok(v.archivedIdentity(q.id));assert.ok(actual.questions[i].options.every(o=>o.why?.length>20));archived++;}
   }
   cohort.push({g,actual,rp,num:current.findIndex(x=>x.id===actual.id)+1});
 }
 assert.equal(counted,814);assert.equal(archived,44);assert.equal(cohort.filter(c=>c.rp).length,26);
 const side=ctx.window.EC700QualityRows,shared=ctx.window.EC700OptionReasons;const inline=new Set(m.revisions.flatMap(r=>r.replacements.flatMap(p=>p.group.questions.map(q=>q.id))));const counters={sidecar:0,shared:0,inline:0};let total=0;
 for(const g of v.allCurrent().filter(g=>g.exam_type==='LR'))for(const q of g.questions){const z=rich(q);let kind;if(Object.hasOwn(side,q.id))kind='sidecar';else if(g.part===2&&shared&&Object.hasOwn(shared,q.id))kind='shared';else if(inline.has(q.id))kind='inline';assert.ok(kind,q.id+' deep coverage missing');assert.equal(z.correct,q.correct);assert.ok(z.options.every(o=>o.why?.trim()),q.id);counters[kind]++;total++;}
 assert.equal(total,10000);assert.deepEqual(counters,{sidecar:8939,shared:645,inline:416});
 console.log('PASS exact 814 authored original rows, 770 active sidecars and 44 same-key revisions, all 10,000 active questions classified as personally reviewed sidecar, shared or inline');

 if(process.argv.includes('--static'))return;
 const {chromium}=require('playwright');
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));let tested=0;
  for(const {g,actual,rp,num} of cohort){
   const url=base+'/v201/v700.html?skill=reading&exam='+g.exam+'&part='+g.part+'&mode=questions&group='+num;
   await page.goto(url);await page.locator('.question').first().waitFor({timeout:45000});assert.equal(await page.locator('.question').count(),actual.questions.length);
   assert.equal(await page.locator('.v700-option-reasons').count(),0);assert.equal(await page.locator('.source mark.evidence').count(),0);assert.equal(await page.getByText('Dịch dẫn chứng:',{exact:false}).count(),0);
   for(const q of actual.questions){const choices=page.locator('[data-q="'+q.id+'"]');assert.equal(await choices.count(),4);await choices.nth(q.correct).check();tested++}
   await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();await page.locator('.answer-note').first().waitFor({timeout:45000});
   assert.equal(await page.locator('.v700-option-reasons').count(),actual.questions.length);assert.equal(await page.locator('.v700-option-reasons p').count(),4*actual.questions.length);
   for(const [i,q] of actual.questions.entries()){const expected=rich(q),lines=await page.locator('.v700-option-reasons').nth(i).locator('p').allTextContents();assert.equal(lines.length,4);
    for(let j=0;j<4;j++){assert.ok(lines[j].startsWith(String.fromCharCode(65+j)+'. '+(j===q.correct?'Đúng':'Sai')),q.id+': '+lines[j]);assert.ok(lines[j].includes(label(expected.options[j].why,j===q.correct)),q.id+': '+j)}
   }
   assert.ok((await page.locator('main').innerText()).includes(actual.questions.length+'/'+actual.questions.length+' câu đúng'),actual.id);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),actual.id);
   if(g.part===5&&rp){assert.ok((await page.locator('main').innerText()).includes(actual.questions[0].completed),actual.id);}
   if(g.part===6){assert.equal(await page.getByText('Dịch dẫn chứng:',{exact:false}).count(),actual.questions.length);assert.ok(await page.locator('.source mark.evidence').count()>0,actual.id);}
   if(rp){await page.goto(url+'&revision='+rp.r.parent);await page.locator('[data-q]').first().waitFor({timeout:45000});assert.equal(await page.locator('[data-q]').first().getAttribute('data-q'),g.questions[0].id);assert.match(await page.locator('main').textContent(),/Bản lưu trữ/);}
   if(tested%50<actual.questions.length)console.log('Reading browser checked',tested,'of 814');
  }
  assert.equal(tested,814);const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v201-exam-drill-v1')||'{}'));
  for(const {g,actual,rp} of cohort){assert.equal(saved.groups[actual.id].correct,actual.questions.length);assert.equal(saved.groups[actual.id].total,actual.questions.length);if(rp)assert.ok(!saved.groups[g.id])}
  assert.deepEqual(errors,[]);console.log('PASS all 814 actual Reading answers, per-option reasons, current and archived routes, score identity, mobile and zero errors');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
