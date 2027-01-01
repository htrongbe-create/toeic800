/* Regression for stale completed stems in immutable revised Part5 questions. */
const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}catch{res.writeHead(404);res.end()}});
const complete=q=>q.en.replace(/_{3,}|-{4,}/,q.options[q.correct].en);
(async()=>{
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')).lessons,ctx=vm.createContext({window:{}});
 for(const f of ['v700/revision-data.js','v700/revision-core.js'])vm.runInContext(await fs.readFile(path.join(root,f),'utf8'),ctx);
 const v=ctx.ECRevisionBank.build(bank,ctx.window.EC700Revisions),cases=[],all=[];
 for(const g of v.allCurrent().filter(g=>g.part===5&&g.id.startsWith('v700-repair-'))){const q=g.questions[0];assert.equal((q.en.match(/_{3,}|-{4,}/g)||[]).length,1,q.id);const expected=complete(q),num=v.resolve(g.exam).filter(x=>x.part===5).findIndex(x=>x.id===g.id)+1;assert.ok(num>0);
  const item={g,q,expected,num};all.push(item);if(q.completed&&q.completed!==expected)cases.push(item);
 }
 assert.ok(all.length>=49);assert.ok(cases.some(c=>c.q.id==='v700-repair-r1-lr02-p5-08-q1'),'Known stale stem must be covered');
 const app=await fs.readFile(path.join(root,'v201/v700-app.js'),'utf8');assert.ok(app.includes("(q.id||'').startsWith('v700-repair-')?q.en.replace(/_{3,}|-{4,}/,q.options[q.correct].en)"));
 console.log('PASS all revised Part5 stems have exact single blank; '+cases.length+' stale stored completed fields handled by render-only fix');
 if(process.argv.includes('--static-only'))return;
 const {chromium}=require('playwright');await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
 try{browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));const control=all.find(c=>!cases.includes(c));assert.ok(control);let tested=0;
  for(const {g,q,expected,num} of [...cases,control]){
   await page.goto(base+'/v201/v700.html?skill=reading&exam='+g.exam+'&part=5&mode=questions&group='+num);await page.locator('.question h3').waitFor({timeout:45000});assert.ok((await page.locator('.question h3').innerText()).includes(q.en));
   const choices=page.locator('[data-q="'+q.id+'"]');assert.equal(await choices.count(),4);assert.equal(await page.locator('.v700-option-reasons').count(),0);await choices.nth(q.correct).check();await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();
   await page.locator('.answer-note').first().waitFor({timeout:45000});assert.equal((await page.locator('.question h3').innerText()).trim(),'1. '+expected,q.id);assert.equal(await page.locator('.v700-option-reasons p').count(),4);assert.match(await page.locator('main').innerText(),/1\/1 câu đúng/);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));tested++;
  }
  assert.equal(tested,cases.length+1);assert.deepEqual(errors,[]);console.log('PASS actual browser '+tested+' revised Part5 correct completed stems, all answer reasons and scoring preserved');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
