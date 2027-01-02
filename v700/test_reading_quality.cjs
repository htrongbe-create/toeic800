const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]);const types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}catch{res.writeHead(404);res.end()}});
(async()=>{
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')).lessons,context=vm.createContext({window:{}});
 for(const file of ['v86/exam-v86-core.js','v700/revision-data.js','v700/revision-core.js','v700/quality-reviewed.js','v700/quality-engine.js'])vm.runInContext(await fs.readFile(path.join(root,file),'utf8'),context);
 const m=context.window.EC700Revisions,view=context.ECRevisionBank.build(bank,m),readm=m.readingQualityRevisions;
 assert.equal(readm.newGroups,17);assert.equal(readm.preservedArchivedQualityRows[0],'v89-lr07-p5-30-q1');
 const last=m.revisions.filter(v=>[['LR07','r1'],['LR09','r1'],['LR10','r2'],['LR11','r1'],['LR12','r3'],['LR13','r1'],['LR14','r2']].some(([e,r])=>v.exam===e&&v.id===r));assert.equal(last.flatMap(v=>v.replacements).length,17);
 assert.equal(view.allCurrent().filter(g=>g.exam_type==='LR').flatMap(g=>g.questions).length,10000);
 for(const v of last){
  assert.ok(view.versions(v.exam).includes(v.id));assert.deepEqual(view.resolve(v.exam).filter(g=>g.part===5),view.resolve(v.exam,v.id).filter(g=>g.part===5));
  assert.deepEqual(view.resolve(v.exam,v.parent).filter(g=>g.part<=4),view.resolve(v.exam,v.id).filter(g=>g.part<=4));
  for(const p of v.replacements){const old=bank.find(g=>g.id===p.baseGroupId);assert.ok(old&&old.part===5);assert.equal(old.questions[0].correct,p.group.questions[0].correct);assert.notEqual(old.questions[0].id,p.group.questions[0].id);assert.ok(view.archivedIdentity(old.questions[0].id));assert.equal(p.group.questions[0].options.length,4);assert.ok(p.group.questions[0].options.every(o=>o.why?.length>20))}
 }
 assert.ok(view.versions('LR12').includes('r3'));assert.ok(view.versions('LR10').includes('r2'));assert.ok(view.versions('LR14').includes('r2'));
 const old=bank.find(g=>g.id==='v89-lr07-p5-30').questions[0];assert.ok(context.window.EC700Quality.view(old).options.every(o=>o.why?.length>20));
 const report=JSON.parse(await fs.readFile(path.join(root,'v700/quality-report.json'),'utf8'));assert.equal(report.parts['5'].withOptionReasons,1500);assert.equal(report.activeReadingRevisions,17);assert.equal(report.historicalReviewedCount,50+(m.readingDeepRevisions?.preservedArchivedQualityRows.length||0)+(m.readingDeepBatchRevisions?.preservedArchivedQualityRows.length||0)+(m.readingFollowupRevisions?.preservedArchivedQualityRows.length||0)+(m.readingP7CompletionRevisions?.preservedArchivedQualityRows.length||0)+(m.readingGrammarCompletionRevisions?.preservedArchivedQualityRows.length||0));
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const v of last){
   const p=v.replacements[0],num=bank.filter(g=>g.exam===v.exam&&g.part===5).findIndex(g=>g.id===p.baseGroupId)+1,expected=p.group.questions[0];
   const url=base+'/v201/v700.html?skill=reading&exam='+v.exam+'&part=5&mode=questions&group='+num;
   await page.goto(url);await page.locator('[data-q]').first().waitFor({timeout:45000});assert.equal(await page.locator('[data-q]').first().getAttribute('data-q'),expected.id);assert.equal(await page.locator('.v700-option-reasons').count(),0);
   await page.locator('[data-q]').nth(expected.correct).check();await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();
   await page.locator('.v700-option-reasons').first().waitFor({timeout:45000});const rows=await page.locator('.v700-option-reasons').first().locator('p').allTextContents();assert.equal(rows.length,4);for(let i=0;i<4;i++)assert.ok(rows[i].includes(expected.options[i].why));assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   await page.goto(url+'&revision='+v.parent);await page.locator('[data-q]').first().waitFor({timeout:45000});assert.equal(await page.locator('[data-q]').first().getAttribute('data-q'),bank.find(g=>g.id===p.baseGroupId).questions[0].id);assert.match(await page.locator('main').textContent(),/Bản lưu trữ/);
  }
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v201-exam-drill-v1')||'{}'));for(const v of last)assert.equal(saved.groups[v.replacements[0].group.id].correct,1);
  assert.deepEqual(errors,[]);console.log('PASS 17 reading revision IDs, 7 actual current/archived sample routes, unchanged original audio and all 1500 P5 option explanations');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
