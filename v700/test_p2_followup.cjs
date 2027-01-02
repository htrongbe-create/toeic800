const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}catch{res.writeHead(404);res.end()}});
const label=(text,correct)=>String(text).replace(correct?/^\s*Đúng:\s*/i:/^\s*Sai:\s*/i,'');
(async()=>{
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')).lessons,ctx=vm.createContext({window:{}});
 for(const f of ['v86/exam-v86-core.js','v700/revision-data.js','v700/revision-core.js','v700/part2-option-reasons.js','v700/quality-reviewed.js','v700/quality-engine.js'])vm.runInContext(await fs.readFile(path.join(root,f),'utf8'),ctx);
 const v=ctx.ECRevisionBank.build(bank,ctx.window.EC700Revisions),rich=q=>ctx.window.EC700Quality.view(q),report=JSON.parse(await fs.readFile(path.join(root,'v700/quality-report.json'),'utf8'));
 assert.equal(report.optionReasonsCount,10000);assert.equal(report.newlyReviewedCount,8939);assert.equal(report.historicalReviewedCount,147);assert.equal(report.parts['2'].newlyReviewed,552);assert.equal(report.parts['2'].withOptionReasons,1250);assert.equal(report.part2ReasonsSharedAcrossReviewRoutes,645);
 const cohort=[];let corrected=0;
 for(const n of [2,3,4,5,15,16,17,18,19,20,21,22,23,24,27]){
  const exam='LR'+String(n).padStart(2,'0'),groups=v.resolve(exam).filter(g=>g.part===2),s=JSON.parse(await fs.readFile(path.join(__dirname,'quality',exam+'-p2.json'),'utf8'));
  assert.equal(s.reviewed,n===18?24:n===27?5:25);assert.equal(Object.keys(s.rows).length,s.reviewed);
  for(const [i,g] of groups.entries()){const q=g.questions[0],r=s.rows[q.id];if(!r)continue;const original=bank.find(x=>x.id===g.id);assert.ok(original&&original.questions[0].id===q.id);assert.equal(g.questions.length,1);assert.equal(g.source.length,4);
   const expected=rich(q);assert.equal(expected.correct,q.correct);assert.equal(expected.en,q.en);assert.equal(expected.vi,q.vi);assert.equal(expected.why,r.why);assert.deepEqual(Array.from(expected.options,o=>o.why),r.reasons);assert.deepEqual(Array.from(expected.options,o=>[o.en,o.vi]),Array.from(q.options,o=>[o.en,o.vi]));
   if(n===27){assert.notEqual(expected.why,q.why);corrected++}cohort.push({exam,g,q,num:i+1});}
 }
 assert.equal(cohort.length,354);assert.equal(corrected,5);console.log('PASS 349 new original P2 and 5 corrected shared rationales, exact stems/choices/keys/source identity');if(process.argv.includes('--static'))return;
 const {chromium}=require('playwright');await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));let checked=0,played=0;const audioSamples=new Set(['LR02','LR15','LR19','LR23','LR27']);
  for(const {exam,g,q,num} of cohort){
   const url=base+'/v201/v700.html?skill=listening&exam='+exam+'&part=2&mode=questions&group='+num;await page.goto(url);await page.locator('.question').first().waitFor({timeout:45000});assert.equal(await page.locator('.question').count(),1);
   assert.equal(await page.locator('.v700-option-reasons').count(),0);const choices=page.locator('[data-q="'+q.id+'"]');assert.equal(await choices.count(),3);
   if(audioSamples.delete(exam)){
    await page.getByRole('button',{name:'▶ Nghe bài'}).click();await page.waitForFunction(()=>[...document.querySelectorAll('audio')].some(a=>a.readyState>=2&&a.currentTime>0.03),{},{timeout:20000});const src=await page.locator('audio').first().evaluate(a=>a.currentSrc);assert.ok(src.includes('.mp3'),exam);await page.getByRole('button',{name:'Dừng',exact:true}).click();played++;
   }
   await choices.nth(q.correct).check();await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();await page.locator('.v700-option-reasons').waitFor({timeout:45000});
   assert.equal(await page.locator('.v700-option-reasons').count(),1);const lines=await page.locator('.v700-option-reasons p').allTextContents();assert.equal(lines.length,3);const expected=rich(q);
   for(let j=0;j<3;j++){assert.ok(lines[j].startsWith(String.fromCharCode(65+j)+'. '+(j===q.correct?'Đúng':'Sai')),q.id);assert.ok(lines[j].includes(label(expected.options[j].why,j===q.correct)),q.id+': '+j)}
   assert.match(await page.locator('main').innerText(),/1\/1 câu đúng/);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),q.id);checked++;
   if(checked%50===0)console.log('P2 actual browser checked',checked,'of 354');
  }
  assert.equal(checked,354);assert.equal(played,5);assert.deepEqual(errors,[]);console.log('PASS all 354 actual P2 answers and explanations, 5 existing MP3 playback routes, corrected single reason blocks, no mobile overflow or page errors');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
