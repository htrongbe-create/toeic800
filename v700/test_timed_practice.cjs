const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const root=path.resolve(process.argv[2]),types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.jpg':'image/jpeg','.png':'image/png'};
const server=http.createServer(async(req,res)=>{try{let u=new URL(req.url,'http://localhost'),p=path.resolve(root,'.'+decodeURIComponent(u.pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}catch{res.writeHead(404);res.end()}});
const sha=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,12);
const snapshot=p=>p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])));
(async()=>{
 const html=await fs.readFile(path.join(root,'v700/timed-practice.html'),'utf8');for(const f of ['timed-practice.css','timed-practice.js','revision-core.js','revision-data.js','part2-option-reasons.js','quality-reviewed.js','quality-engine.js'])assert.ok(html.includes(f+'?v='+sha(await fs.readFile(path.join(root,'v700',f)))));
 const vm=require('node:vm'),ctx={};ctx.window=ctx;vm.createContext(ctx);for(const f of ['revision-core.js','revision-data.js'])vm.runInContext(await fs.readFile(path.join(root,'v700',f),'utf8'),ctx);
 const bankData=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'))),resolved=ctx.ECRevisionBank.build(bankData.lessons,ctx.EC700Revisions);
 let fileCount=0,charts=0;
 for(let i=1;i<=50;i++){const exam='LR'+String(i).padStart(2,'0'),gs=resolved.resolve(exam);assert.equal(gs.reduce((n,g)=>n+g.questions.length,0),200);
  for(const g of gs){if(g.graphic){assert.ok(Array.isArray(g.graphic.columns)&&Array.isArray(g.graphic.rows));charts++}const refs=[...(g.part<5?g.source.map(x=>x.plannedAudio):[]),...(g.part===3||g.part===4?g.questions.filter(q=>q.plannedAudio).map(q=>q.plannedAudio):[]),...(g.image?[g.image]:[])];
   if(g.part<5)assert.ok(refs.length);
   for(const ref of refs){assert.ok(typeof ref==='string'&&ref&&!/[:?#\\]/.test(ref),g.id);const file=path.resolve(root,'v86',ref);assert.ok(file.startsWith(root+path.sep));const stat=await fs.stat(file);assert.ok(stat.isFile()&&stat.size>0,file);fileCount++}
  }
 }
 assert.equal(charts,215);console.log('PASS revision and quality pins, all current 50 exams and '+fileCount+' referenced audio/image files, 215 exact charts');
 if(process.argv.includes('--static'))return
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port,{chromium}=require('playwright'),browser=await chromium.launch({headless:true});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 await p.goto(base+'/v700/index.html#exam');await p.getByRole('link',{name:/Reading · 75 phút/}).click();await p.waitForFunction(()=>document.querySelector('#exam')?.options.length===50);
 assert.match(await p.locator('#selection').innerText(),/100 câu · 75 phút/);
 await p.locator('#listen-only').click();assert.match(await p.locator('#selection').innerText(),/100 câu · 45 phút/);
 await p.locator('#clear').click();assert.ok(await p.locator('#preflight').isDisabled());
 await p.locator('#exam').selectOption('LR50');await p.locator('#parts input[value="5"]').check();assert.match(await p.locator('#selection').innerText(),/30 câu · 12 phút/);
 const initial=await snapshot(p);await p.locator('#preflight').click();await p.locator('#start').waitFor();await p.waitForFunction(()=>!document.querySelector('#start').disabled);
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'))),first=resolved.resolve('LR50').find(g=>g.part===5);assert.ok(first);
 await p.locator('#start').click();assert.equal(await p.locator('#group').getAttribute('data-group-id'),first.id);assert.equal(await p.locator('#result').isVisible(),false);
 await p.locator('#group input[type="radio"]').nth(first.questions[0].correct).check();assert.match(await p.locator('#count').innerText(),/1\/30/);await p.locator('#next').click();await p.locator('#previous').click();assert.ok(await p.locator('#group input[type="radio"]').nth(first.questions[0].correct).isChecked());
 await p.locator('#submit').click();assert.match(await p.locator('#summary').innerText(),/1\/30 câu đúng/);assert.ok(await p.locator('#result').isVisible());await p.locator('#wrong').click();assert.equal(await p.locator('.review-question').count(),29);
 assert.deepEqual(await snapshot(p),initial);
 await p.locator('#restart').click();await p.locator('#clear').click();await p.locator('#parts input[value="1"]').check();assert.match(await p.locator('#selection').innerText(),/6 câu · 4 phút/);
 await p.locator('#preflight').click();await p.waitForFunction(()=>!document.querySelector('#start').disabled,{},{timeout:45000});
 await p.locator('#start').click();assert.ok(await p.locator('#group img').evaluate(img=>img.complete&&img.naturalWidth>0||img.getAttribute('src').includes('/v86/')));
 assert.match(await p.locator('#group').innerText(),/Chọn đáp án nghe được/);assert.ok(!(await p.locator('#group').innerText()).includes('Some tables are being stacked'));assert.equal(await p.locator('#group input[type="radio"]').count(),4);
 const clip=p.waitForResponse(r=>r.url().endsWith('.mp3')&&r.request().method()==='GET'&&r.ok(),{timeout:15000});await p.locator('#play').click();await clip;await p.waitForFunction(()=>document.querySelector('#player').currentTime>0.05,{},{timeout:15000});
 assert.ok(await p.locator('#play').isDisabled());assert.ok(await p.locator('#next').isDisabled());await p.locator('#submit').click();assert.ok(await p.locator('#result').isVisible());assert.match(await p.locator('#summary').innerText(),/nhóm nghe chưa phát xong/);assert.ok(await p.locator('#player').evaluate(a=>a.paused));
 await p.locator('#restart').click();await p.locator('#clear').click();const g=resolved.resolve('LR50').find(g=>g.graphic);assert.ok(g);
 await p.locator('#parts input[value="'+g.part+'"]').check();await p.locator('#preflight').click();await p.waitForFunction(()=>!document.querySelector('#start').disabled,{},{timeout:45000});await p.locator('#start').click();
 const gs=resolved.resolve('LR50').filter(z=>z.part===g.part),which=gs.findIndex(z=>z.id===g.id);
 if(!await p.locator('#run details').evaluate(e=>e.open))await p.locator('#run details summary').click();await p.locator('#nav button').nth(which).click();await p.locator('.graphic-wrap caption').waitFor();assert.equal(await p.locator('.graphic-wrap caption').innerText(),g.graphic.title);assert.deepEqual(await p.locator('.graphic-wrap tbody tr').allTextContents(),Array.from(g.graphic.rows,row=>row.join('')));assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.equal(await p.locator('#group .review-source').count(),0);assert.equal(await p.locator('#group .passage').count(),0);
 await p.locator('#submit').click();assert.ok(await p.locator('#result').isVisible());
 await p.locator('#wrong').click();const result=p.locator('[data-review-group="'+g.id+'"]');await result.locator('summary').click();
 assert.equal(await result.locator('.graphic-wrap caption').textContent(),g.graphic.title);
 assert.equal(await result.locator('.review-source p[lang=en]').first().textContent(),g.source[0].en);
 if(g.source[0].vi)assert.equal(await result.locator('.review-source p[lang=vi]').first().textContent(),g.source[0].vi);
 await result.locator('[data-review-clip="0"]').click();
 await result.locator('audio').waitFor();await p.waitForFunction(id=>document.querySelector('[data-review-group="'+id+'"] audio')?.currentTime>0.05,g.id,{timeout:15000});
 await result.locator('summary').click();await p.waitForFunction(id=>document.querySelector('[data-review-group="'+id+'"] audio')?.paused,g.id);
 assert.deepEqual(await snapshot(p),initial);
 await p.locator('#restart').click();await p.locator('#clear').click();await p.locator('#parts input[value="7"]').check();await p.locator('#preflight').click();await p.waitForFunction(()=>!document.querySelector('#start').disabled);
 await p.locator('#start').click();const triple=resolved.resolve('LR50').filter(x=>x.part===7)[12];assert.equal(triple.documentCount,3);
 if(!await p.locator('#run details').evaluate(e=>e.open))await p.locator('#run details summary').click();await p.locator('#nav button').nth(12).click();assert.equal(await p.locator('#group').getAttribute('data-group-id'),triple.id);assert.equal(await p.locator('#group .passage').count(),3);
 assert.equal(await p.locator('#group [lang=vi],#group .review-source').count(),0);
 await p.locator('#submit').click();await p.locator('#wrong').click();const tri=p.locator('[data-review-group="'+triple.id+'"]');await tri.locator('summary').click();await tri.locator('.review-source .passage').first().waitFor({state:'visible',timeout:10000});assert.equal(await tri.locator('.review-source .passage').count(),3);
 assert.deepEqual(await tri.locator('.review-source p[lang=en]').allTextContents(),Array.from(triple.source,x=>x.en));assert.deepEqual(await tri.locator('.review-source p[lang=vi]').allTextContents(),Array.from(triple.source).filter(x=>x.vi).map(x=>x.vi));
 if(triple.vocab?.length){const v=triple.vocab.find(x=>x.en&&x.vi);assert.ok(v);const b=tri.locator('[data-timed-basket-term]').first();const term=await b.getAttribute('data-timed-basket-term');await b.click();
  const saved=await p.evaluate(term=>JSON.parse(localStorage.getItem('ec-v700-dict-words-v1'))[term],term);assert.ok(saved.vi&&saved.exam==='LR50'&&saved.part===7);
  const before=await snapshot(p);await b.click();assert.deepEqual(await snapshot(p),before);
  const after=await snapshot(p);delete after['ec-v700-dict-words-v1'];assert.deepEqual(after,initial);
 }else assert.deepEqual(await snapshot(p),initial);
 assert.deepEqual(errors,[]);console.log('PASS actual timed Reading/Listening/Part selection, exact answer grade, MP3 once, early-submit warning, no old history writes');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});