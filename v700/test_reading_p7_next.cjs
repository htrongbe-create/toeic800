const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error();const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}catch{res.writeHead(404);res.end()}});
const label=(text,correct)=>String(text).replace(correct?/^\s*Đúng:\s*/i:/^\s*Sai:\s*/i,'');
(async()=>{
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')).lessons,ctx=vm.createContext({window:{}});
 for(const f of ['v86/exam-v86-core.js','v700/revision-data.js','v700/revision-core.js','v700/quality-reviewed.js','v700/quality-engine.js'])vm.runInContext(await fs.readFile(path.join(root,f),'utf8'),ctx);
 const m=ctx.window.EC700Revisions,v=ctx.ECRevisionBank.build(bank,m),rich=q=>ctx.window.EC700Quality.view(q),report=JSON.parse(await fs.readFile(path.join(root,'v700/quality-report.json'),'utf8'));
 assert.equal(report.questionCount,10000);assert.equal(report.optionReasonsCount,10000);assert.equal(report.newlyReviewedCount,8939);assert.equal(report.historicalReviewedCount,147);assert.equal(report.parts['7'].newlyReviewed,2533);
 const cohort=[];let count=0;
 for(let n=15;n<=20;n++){
  const exam='LR'+n,groups=v.resolve(exam).filter(g=>g.part===7),s=JSON.parse(await fs.readFile(path.join(__dirname,'quality',exam+'-p7.json'),'utf8'));
  assert.equal(s.reviewed,54);assert.equal(Object.keys(s.rows).length,54);const original=bank.filter(g=>g.exam===exam&&g.part===7);assert.equal(groups.length,original.length);
  for(const [i,g] of groups.entries()){
   assert.equal(g.id,original[i].id,'No archived group shall be replaced in the metadata-only cohort');
   for(const q of g.questions){const r=s.rows[q.id],expected=rich(q);assert.ok(r,q.id);assert.equal(expected.correct,q.correct);assert.equal(expected.why,r.why);assert.deepEqual(Array.from(expected.options,o=>o.why),r.reasons);assert.equal(expected.evidence,r.evidence);assert.equal(expected.evidenceVi,r.evidenceVi);
    assert.ok(expected.evidence.split('…').every(f=>g.source.some(s=>s.en.includes(f.trim()))));assert.ok(r.evidenceVi);count++;}
   cohort.push({exam,g,num:i+1});
  }
 }
 assert.equal(count,324);console.log('PASS 324 exact active original LR15–20 P7 questions, 1296 reasons, all bilingual source anchors and keys');if(process.argv.includes('--static'))return;
 const {chromium}=require('playwright');await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));let checked=0;
  for(const {exam,g,num} of cohort){
   const url=base+'/v201/v700.html?skill=reading&exam='+exam+'&part=7&mode=questions&group='+num;await page.goto(url);await page.locator('.question').first().waitFor({timeout:45000});assert.equal(await page.locator('.question').count(),g.questions.length);
   assert.equal(await page.locator('.v700-option-reasons').count(),0);assert.equal(await page.locator('.source mark.evidence').count(),0);assert.equal(await page.getByText('Dịch dẫn chứng:',{exact:false}).count(),0);
   for(const q of g.questions){const choices=page.locator('[data-q="'+q.id+'"]');assert.equal(await choices.count(),4);await choices.nth(q.correct).check();checked++}
   await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();await page.locator('.answer-note').first().waitFor({timeout:45000});assert.equal(await page.locator('.v700-option-reasons').count(),g.questions.length);assert.equal(await page.locator('.v700-option-reasons p').count(),4*g.questions.length);
   for(const [i,q] of g.questions.entries()){const e=rich(q),rs=await page.locator('.v700-option-reasons').nth(i).locator('p').allTextContents();assert.equal(rs.length,4);for(let j=0;j<4;j++){assert.ok(rs[j].startsWith(String.fromCharCode(65+j)+'. '+(j===q.correct?'Đúng':'Sai')),q.id);assert.ok(rs[j].includes(label(e.options[j].why,j===q.correct)),q.id+': '+j)}}
   assert.ok((await page.locator('main').innerText()).includes(g.questions.length+'/'+g.questions.length+' câu đúng'));assert.equal(await page.getByText('Dịch dẫn chứng:',{exact:false}).count(),g.questions.length);assert.ok(await page.locator('.source mark.evidence').count()>0,g.id);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),g.id);
   if(checked%54===0)console.log('P7 actual browser checked',checked,'of 324');
  }
  assert.equal(checked,324);const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v201-exam-drill-v1')||'{}'));for(const {g} of cohort){assert.equal(saved.groups[g.id].correct,g.questions.length);assert.equal(saved.groups[g.id].total,g.questions.length)}assert.deepEqual(errors,[]);console.log('PASS 324 actual P7 answers, explanations, evidence, original scoring IDs and mobile no-overflow');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
