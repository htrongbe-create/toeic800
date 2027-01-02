const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error();const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}catch{res.writeHead(404);res.end()}});
const files=["LR02-p7","LR03-p7","LR04-p7","LR05-p7","LR21-p7","LR23-p7","LR25-p7","LR26-p7","LR27-p7","LR28-p7","LR29-p7","LR30-p7","LR31-p7","LR32-p7","LR33-p7","LR34-p7","LR35-p7","LR36-p7","LR37-p7","LR38-p7","LR39-p7","LR40-p7","LR41-p7","LR42-p7","LR43-p7","LR44-p7","LR45-p7","LR46-p7","LR47-p7","LR48-p7","LR49-p7","LR50-p7"];
const label=(text,correct)=>String(text).replace(correct?/^\s*Đúng:\s*/i:/^\s*Sai:\s*/i,'');
(async()=>{
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')).lessons,ctx=vm.createContext({window:{}});
 for(const f of ['v86/exam-v86-core.js','v700/revision-data.js','v700/revision-core.js','v700/quality-reviewed.js','v700/quality-engine.js'])vm.runInContext(await fs.readFile(path.join(root,f),'utf8'),ctx);
 const m=ctx.window.EC700Revisions,v=ctx.ECRevisionBank.build(bank,m),meta=m.readingP7CompletionRevisions,rich=q=>ctx.window.EC700Quality.view(q);
 assert.equal(meta.groups,3);assert.equal(meta.questions,15);assert.equal(meta.part5,0);assert.equal(meta.part6,0);assert.equal(meta.part7,15);assert.equal(meta.preservedArchivedQualityRows.length,15);
 const report=JSON.parse(await fs.readFile(path.join(root,'v700/quality-report.json'),'utf8'));assert.equal(report.optionReasonsCount,10000);assert.equal(report.newlyReviewedCount,8169);assert.equal(report.historicalReviewedCount,103);assert.equal(report.activeReadingP7CompletionRevisions,15);assert.equal(report.parts[7].newlyReviewed,2533);assert.equal(report.parts[7].evidenceEn,2700);assert.equal(report.parts[7].evidenceVi,2700);
 const sources=new Map();for(const name of files){const d=JSON.parse(await fs.readFile(path.join(__dirname,'quality',name+'.json'),'utf8'));assert.equal(d.reviewed,Object.keys(d.rows).length);for(const [id,r] of Object.entries(d.rows)){assert.ok(!sources.has(id));sources.set(id,r)}}assert.equal(sources.size,1703);
 const originalRevs=new Set(['LR23:r2','LR48:r3']),revs=m.revisions.filter(r=>originalRevs.has(r.exam+':'+r.id));assert.equal(revs.length,2);
 const replacements=new Map();for(const r of revs)for(const p of r.replacements){assert.ok(!replacements.has(p.baseGroupId));replacements.set(p.baseGroupId,{r,p})}assert.equal(replacements.size,3);
 const cohort=[];let counted=0,archived=0;
 for(const g of bank){if(!g.questions?.some(q=>sources.has(q.id)))continue;assert.ok(g.questions.every(q=>sources.has(q.id)));const rp=replacements.get(g.id);
   const current=v.resolve(g.exam).filter(x=>x.part===g.part),actual=rp?current.find(x=>x.id===rp.p.group.id):current.find(x=>x.id===g.id);assert.ok(actual,g.id);assert.equal(actual.questions.length,g.questions.length);
   for(const [i,q] of g.questions.entries()){
     const row=sources.get(q.id),orig=rich(q);assert.equal(orig.correct,q.correct);assert.equal(orig.why,row.why);assert.deepEqual(Array.from(orig.options,o=>o.why),row.reasons);assert.equal(actual.questions[i].correct,q.correct);counted++;
     if(g.part===7){assert.equal(orig.evidence,row.evidence);assert.equal(orig.evidenceVi,row.evidenceVi);assert.ok(orig.evidenceVi);assert.ok(orig.evidence.split('…').every(f=>g.source.some(s=>s.en.includes(f.trim()))));}
     if(rp){assert.ok(meta.preservedArchivedQualityRows.includes(q.id));assert.ok(v.archivedIdentity(q.id));assert.ok(actual.questions[i].options.every(o=>o.why?.length>20));archived++;}
   }
   cohort.push({g,actual,rp,num:current.findIndex(x=>x.id===actual.id)+1});
 }
 assert.equal(counted,1703);assert.equal(archived,15);assert.equal(cohort.filter(c=>c.rp).length,3);
 const all=v.allCurrent().filter(g=>g.exam_type==='LR'&&g.part===7);let reviewed=0;for(const g of all)for(const q of g.questions){const z=rich(q);assert.ok(z.evidenceVi&&z.evidence&&z.options.length===4&&z.options.every(o=>o.why?.length>20),q.id);assert.ok(z.evidence.split('…').every(f=>g.source.some(s=>s.en.includes(f.trim()))),q.id);reviewed++}assert.equal(reviewed,2700);console.log('PASS exact 1703 authored original P7 rows, 1688 active sidecars and 15 same-key revisions, all 2700 current P7 source anchors');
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
   if(g.part===7){assert.equal(await page.getByText('Dịch dẫn chứng:',{exact:false}).count(),actual.questions.length);assert.ok(await page.locator('.source mark.evidence').count()>0,actual.id);}
   if(rp){await page.goto(url+'&revision='+rp.r.parent);await page.locator('[data-q]').first().waitFor({timeout:45000});assert.equal(await page.locator('[data-q]').first().getAttribute('data-q'),g.questions[0].id);assert.match(await page.locator('main').textContent(),/Bản lưu trữ/);}
   if(tested%50<actual.questions.length)console.log('Reading browser checked',tested,'of 1703');
  }
  assert.equal(tested,1703);const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v201-exam-drill-v1')||'{}'));
  for(const {g,actual,rp} of cohort){assert.equal(saved.groups[actual.id].correct,actual.questions.length);assert.equal(saved.groups[actual.id].total,actual.questions.length);if(rp)assert.ok(!saved.groups[g.id])}
  assert.deepEqual(errors,[]);console.log('PASS all 1703 actual Part 7 answers, per-option reasons, current and archived routes, score identity, mobile and zero errors');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
