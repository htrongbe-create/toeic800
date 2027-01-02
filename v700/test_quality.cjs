const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png'};
const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}catch{res.writeHead(404);res.end()}});
(async()=>{
 const report=JSON.parse(await fs.readFile(path.join(root,'v700/quality-report.json'),'utf8')),bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')),baseGroup=bank.lessons.find(g=>g.exam==='LR01'&&g.part===5);
 const vm=require('node:vm'),context=vm.createContext({window:{}});for(const name of ['part2-option-reasons.js','quality-reviewed.js','quality-engine.js'])vm.runInContext(await fs.readFile(path.join(root,'v700',name),'utf8'),context);
 const view=context.window.EC700Quality.view,original=baseGroup.questions[0],q=view(original);assert.notEqual(q,original);assert.equal(q.correct,original.correct);assert.ok(!original.options[0].why);assert.equal(view({...original,en:'Different wording'}).why,original.why);
 assert.equal(report.questionCount,10000);assert.equal(report.examCount,50);assert.equal(report.newlyReviewedCount,8939);assert.equal(report.activePart7Revisions,25);assert.equal(report.activePart6Revisions,68);assert.equal(report.part6RepairedAmbiguities,19);assert.equal(report.parts['6'].withOptionReasons,800);assert.equal(report.parts['2'].withOptionReasons,1250);assert.equal(report.parts['2'].newlyReviewed,552);assert.equal(report.historicalReviewedCount,147);assert.equal(report.activeReadingDeepRevisions,23);assert.equal(report.activeReadingRevisions,17);assert.equal(report.optionReasonsCount,10000);assert.equal(report.activeLR01Part7Revisions,8);assert.equal(report.activeLR06Part7Revisions,7);assert.equal(report.activeLR07Part7Revisions,12);assert.equal(report.activeLR08Part7Revisions,12);assert.equal(report.activeLR09Part7Revisions,8);assert.equal(report.activeLR10Part7Revisions,14);assert.equal(report.activeLR11Part7Revisions,8);assert.equal(report.activeLR12Part7Revisions,15);assert.equal(report.activeLR13Part7Revisions,17);assert.equal(report.activeLR14Part7Revisions,15);assert.equal(report.parts["7"].withOptionReasons,2700);assert.equal(report.activeLR06Part2Revisions,25);assert.equal(report.parts['5'].withOptionReasons,1500);assert.equal(report.part2ReasonsSharedAcrossReviewRoutes,645);
 assert.equal(q.correct,2);assert.equal(q.options[q.correct].en,'while');assert.ok(q.options.every(o=>o.why?.length>20));assert.ok(q.options[0].why.includes('Despite'));assert.ok(q.options[3].why.includes('During'));
 const authored=context.window.EC700QualityRows;let checked=0;
 for(const g of bank.lessons){for(const raw of g.questions||[]){if(!Object.hasOwn(authored,raw.id))continue;const rich=view(raw);assert.notEqual(rich,raw);assert.equal(rich.correct,raw.correct);assert.equal(rich.en,raw.en);assert.equal(rich.vi,raw.vi);assert.deepEqual(Array.from(rich.options,o=>[o.en,o.vi]),raw.options.map(o=>[o.en,o.vi]));assert.ok(rich.options.every(o=>o.why?.length>20));checked++}}
 assert.equal(checked,report.newlyReviewedCount+report.historicalReviewedCount);assert.equal(checked,9086);
 const sample=view(bank.lessons.find(g=>g.exam==='LR25'&&g.part===2).questions[0]);assert.ok(sample.options.every(o=>o.why?.length>10));
 assert.ok(view(bank.lessons.find(g=>g.exam==='LR01'&&g.part===2).questions[0]).options.every(o=>o.why?.length>10));
 console.log('PASS quality audited report for all 50 forms, LR01 55 new explanations and 645 shared Part2 option explanations (5 moved to corrected exact sidecars); original keys preserved');
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const questionRoute=(exam,p,skill='reading')=>base+'/v201/v700.html?skill='+skill+'&exam='+exam+'&part='+p+'&mode=questions&group=1';
  const chooseSubmit=async()=>{const rs=page.locator('.question');for(const x of await rs.all())await x.locator('input[type=radio]').first().check();await page.getByRole('button',{name:'Kiểm tra đáp án'}).click()};
  await page.goto(questionRoute('LR01',5));await page.locator('.question').first().waitFor({timeout:45000});assert.equal(await page.locator('.v700-option-reasons').count(),0);await chooseSubmit();
  const p5=page.locator('.v700-option-reasons').first();await p5.waitFor({timeout:45000});assert.equal(await p5.locator('p').count(),4);assert.match(await p5.innerText(),/C\. Đúng:.*While/);assert.match(await p5.innerText(),/A\. Sai:.*Despite/);
  await page.goto(questionRoute('LR06',5));await page.locator('.question').first().waitFor({timeout:45000});assert.equal(await page.locator('.v700-option-reasons').count(),0);await chooseSubmit();
  let p6=page.locator('.v700-option-reasons').first();await p6.waitFor({timeout:45000});assert.equal(await p6.locator('p').count(),4);assert.match(await p6.innerText(),/C\. Đúng:.*Specific/);
  // All newly reviewed sample routes expose correct per-option explanations only after submission.
  for(const exam of ['LR10','LR11','LR12','LR13','LR14']){
    const original=bank.lessons.find(g=>g.exam===exam&&g.part===5).questions[0],rich=view(original);
    assert.ok(rich.options.every(o=>o.why?.length>20));
    await page.goto(questionRoute(exam,5));await page.locator('.question').first().waitFor({timeout:45000});
    assert.equal(await page.locator('.v700-option-reasons').count(),0);
    await page.locator('.question input[type=radio]').nth(original.correct).check();
    await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();
    const reasons=page.locator('.v700-option-reasons').first();await reasons.waitFor({timeout:45000});
    const rows=await reasons.locator('p').allTextContents();assert.equal(rows.length,4);
    for(let i=0;i<4;i++){assert.ok(rows[i].includes(rich.options[i].why),exam+': '+i);assert.ok(rows[i].startsWith(String.fromCharCode(65+i)+'. '+(i===original.correct?'Đúng':'Sai')))}
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  const textGroup=bank.lessons.find(g=>g.exam==='LR01'&&g.part===6);
  await page.goto(questionRoute('LR01',6));await page.locator('.question').first().waitFor({timeout:45000});
  assert.equal(await page.locator('.v700-option-reasons').count(),0);
  const qrows=page.locator('.question');assert.equal(await qrows.count(),4);
  for(const [i,raw] of textGroup.questions.entries())await qrows.nth(i).locator('input[type=radio]').nth(raw.correct).check();
  await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();await page.locator('.v700-option-reasons').first().waitFor({timeout:45000});
  assert.equal(await page.locator('.v700-option-reasons').count(),4);
  for(const [i,raw] of textGroup.questions.entries()){
    const rich=view(raw),reasons=await page.locator('.v700-option-reasons').nth(i).locator('p').allTextContents();
    assert.equal(reasons.length,4);assert.ok(reasons[raw.correct].includes(rich.options[raw.correct].why));
  }
  console.log('PASS LR10–14 Part 5 and LR01 Part 6 actual routes, every answer label and rationale after submit');
  await page.goto(questionRoute('LR01',2,'listening'));await page.locator('.question').first().waitFor({timeout:45000});assert.equal(await page.locator('.v700-option-reasons').count(),0);await chooseSubmit();const p2=page.locator('.v700-option-reasons').first();await p2.waitFor({timeout:45000});assert.equal(await p2.locator('p').count(),3);assert.match(await p2.innerText(),/A\. Đúng/);assert.match(await p2.innerText(),/B\. Sai/);
  await page.goto(questionRoute('LR50',7));await page.locator('.question').first().waitFor({timeout:45000});assert.equal(await page.locator('.source mark.evidence').count(),0);assert.equal(await page.getByText('Dịch dẫn chứng:',{exact:false}).count(),0);await chooseSubmit();
  await page.locator('.answer-note').first().waitFor({timeout:45000});assert.ok(await page.locator('.source mark.evidence').count()>0,'Exact evidence must highlight real source');
  assert.ok(await page.getByText('Dịch dẫn chứng:',{exact:false}).count()>0,'Bilingual evidence after submit');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  console.log('PASS actual LR01 P5/P2 reasons, no leakage before submit; LR50 P7 exact text evidence and Vietnamese support on mobile');
  const grammar=await browser.newPage({viewport:{width:320,height:700}});grammar.on('pageerror',e=>errors.push(e.message));
  await grammar.addInitScript(item=>{localStorage.setItem('ec-v700-review-v1',JSON.stringify({['question:'+item.id]:item}))},{kind:'question',id:q.id,exam:'LR01',part:5,group:1,line:1,marked:true,wrong:false});
  await grammar.goto(base+'/v700/grammar-practice.html?filter=marked');await grammar.locator('#start-round').waitFor({timeout:45000});await grammar.waitForFunction(()=>!document.querySelector('#start-round').disabled,{},{timeout:45000});await grammar.locator('#start-round').click();
  assert.match(await grammar.locator('#practice .question').innerText(),/reception desk/);assert.equal(await grammar.locator('.ec700-quality-reasons').count(),0);
  const buttons=grammar.locator('[data-answer]');const choices=await buttons.allTextContents();const correctDisplay=choices.findIndex(t=>/while/i.test(t));assert.ok(correctDisplay>=0);await buttons.nth(correctDisplay).click();
  let reason=grammar.locator('.ec700-quality-reasons');await reason.waitFor({timeout:45000});assert.equal(await reason.locator('p').count(),4);const reasons=await reason.locator('p').allTextContents();assert.ok(reasons.every(t=>!/(Đúng:\s*Đúng:|Sai:\s*Sai:)/i.test(t)));assert.ok(reasons[correctDisplay].includes('Đúng')&&reasons[correctDisplay].includes('While'));assert.equal(reasons.filter(x=>x.includes('Sai')).length,3);assert.ok(await grammar.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);console.log('PASS dedicated Part 5 shuffled-option explanation labels, 320px, zero page errors');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
