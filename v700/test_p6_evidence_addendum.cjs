const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error();const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}catch{res.writeHead(404);res.end()}});
const sourceFolder=path.join(__dirname,'quality-p6-anchors');
const label=(text,correct)=>String(text).replace(correct?/^\s*Đúng:\s*/i:/^\s*Sai:\s*/i,'');
(async()=>{
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')).lessons,ctx=vm.createContext({window:{}});
 for(const f of ['v86/exam-v86-core.js','v700/revision-data.js','v700/revision-core.js','v700/part2-option-reasons.js','v700/quality-reviewed.js','v700/quality-engine.js'])vm.runInContext(await fs.readFile(path.join(root,f),'utf8'),ctx);
 const m=ctx.window.EC700Revisions,v=ctx.ECRevisionBank.build(bank,m),rich=q=>ctx.window.EC700Quality.view(q),report=JSON.parse(await fs.readFile(path.join(root,'v700/quality-report.json'),'utf8'));
 assert.equal(report.questionCount,10000);assert.equal(report.optionReasonsCount,10000);assert.equal(report.newlyReviewedCount,8939);assert.equal(report.historicalReviewedCount,147);assert.equal(report.parts['6'].evidenceEn,800);assert.equal(report.parts['6'].evidenceVi,800);
 const manifest=JSON.parse(await fs.readFile(path.join(sourceFolder,'manifest.json'),'utf8')),sources=new Map();for(const f of manifest.files){const d=JSON.parse(await fs.readFile(path.join(sourceFolder,f.file),'utf8'));for(const [id,r] of Object.entries(d.rows)){assert.ok(!sources.has(id));sources.set(id,r)}}assert.equal(sources.size,132);
 const cohort=[];let part6=0,counted=0;
 for(const g of v.allCurrent().filter(g=>g.exam_type==='LR'&&g.part===6)){
  for(const q of g.questions){const r=rich(q);assert.ok(r.evidence&&r.evidenceVi);assert.equal(r.correct,q.correct);assert.ok(r.evidence.split('…').every(t=>g.source.some(s=>s.en.includes(t.trim()))));part6++;
   if(sources.has(q.id)){const x=sources.get(q.id);assert.equal(r.evidence,x.evidence);assert.equal(r.evidenceVi,x.evidenceVi);assert.equal(r.correct,x.correct);assert.ok(x.evidenceVi.split('…').every(t=>g.source.some(s=>s.vi.includes(t.trim()))));counted++;}
  }
  if(g.questions.some(q=>sources.has(q.id))){assert.ok(g.questions.every(q=>sources.has(q.id)));cohort.push({g,actual:g,rp:null,num:v.resolve(g.exam).filter(x=>x.part===6).findIndex(x=>x.id===g.id)+1})}
 }
 assert.equal(part6,800);assert.equal(counted,132);console.log('PASS all 800 Part 6 bilingual anchors, 132 newly bound to exact EN and VI source');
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
   if(tested%50<actual.questions.length)console.log('Reading browser checked',tested,'of 132');
  }
  assert.equal(tested,132);const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v201-exam-drill-v1')||'{}'));
  for(const {g,actual,rp} of cohort){assert.equal(saved.groups[actual.id].correct,actual.questions.length);assert.equal(saved.groups[actual.id].total,actual.questions.length);if(rp)assert.ok(!saved.groups[g.id])}
  assert.deepEqual(errors,[]);console.log('PASS all 132 actual Part 6 answers, per-option reasons, current and archived routes, score identity, mobile and zero errors');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
