const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const root=path.resolve(process.argv[2]),sparse=process.argv.includes('--sparse'),types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.jpg':'image/jpeg','.png':'image/png'};
const readJSON=async p=>JSON.parse(await fs.readFile(path.join(root,p),'utf8'));
const links={catalog:'/v700/listening-library.html',legacy:'/v201/v700.html'};
const R='ec-v201-exam-drill-v1',C='ec-v700-sentence-progress-v1';
(async()=>{
 const data=await readJSON('v700/listening-availability.json'),bank=await readJSON('v86/v86-toeic.json'),expected=new Map();
 try{const vm=require('node:vm'),ctx={window:{}};vm.runInNewContext(await fs.readFile(path.join(root,'v700/revision-data.js'),'utf8'),ctx);vm.runInNewContext(await fs.readFile(path.join(root,'v700/revision-core.js'),'utf8'),ctx);bank.lessons=ctx.ECRevisionBank.build(bank.lessons,ctx.window.EC700Revisions).allCurrent()}catch(e){if(e.code!=='ENOENT')throw e}
 for(const g of bank.lessons.filter(g=>g.exam_type==='LR'&&g.track==='toeic'&&[1,2,3,4].includes(g.part))){const k=g.exam+':'+g.part,a=expected.get(k)||[];a.push(g);expected.set(k,a)}
 let recordings=0,questions=0,cues=0,groups=0,sourceTotal=0;
 for(const ex of data.exams)for(const [part,gs] of Object.entries(ex.parts)){
   const originals=expected.get(ex.id+':'+part);assert.equal(gs.length,originals.length);
   gs.forEach((g,i)=>{const o=originals[i];groups++;assert.equal(g.id,o.id);assert.equal(g.questions,o.questions.length);questions+=g.questions;assert.equal(g.lines.length,o.source.length);
    g.lines.forEach((l,j)=>{sourceTotal++;const s=o.source[j];assert.equal(l.id,s.id);const audio=path.resolve(root,'v86',s.plannedAudio||s.audio||'');if(l.mp3){assert.ok((awaitStat(audio)),'actual MP3 path');recordings++}else assert.ok(sparse,'No absent source in production manifest');assert.ok(l.cues===0||l.mp3&&l.cues>=2);cues+=l.cues});
   });
 }
 function awaitStat(p){return require('node:fs').existsSync(p)&&require('node:fs').statSync(p).size>=128}
 assert.equal(groups,[...expected.values()].reduce((a,b)=>a+b.length,0));assert.equal(questions,100*data.exams.length);
 assert.ok(recordings>0&&cues>0);assert.equal(data.exams[0].id,'LR01');
 assert.equal(data.exams[0].parts['1'].reduce((s,g)=>s+g.lines.length,0),24);
 assert.equal(data.exams[0].parts['2'].reduce((s,g)=>s+g.lines.length,0),100);
 if(sparse)assert.ok(recordings<sourceTotal);
 const p3=data.exams[0].parts['3'],full=p3.flatMap(g=>g.lines).find(l=>l.mp3),cue=p3.flatMap(g=>g.lines).find(l=>l.cues>1);
 assert.ok(full&&cue);
 const server=http.createServer(async(req,res)=>{try{
   const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error('path');
   const b=await fs.readFile(p),ext=path.extname(p);res.setHeader('content-type',types[ext]||'application/octet-stream');res.setHeader('Accept-Ranges','bytes');
   const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
   if(range&&ext==='.mp3'){const start=+range[1],end=range[2]?Math.min(+range[2],b.length-1):b.length-1;if(start>=b.length||end<start){res.writeHead(416,{'Content-Range':'bytes */'+b.length});res.end();return}res.writeHead(206,{'Content-Range':'bytes '+start+'-'+end+'/'+b.length,'Content-Length':end-start+1});res.end(b.subarray(start,end+1));return}
   res.setHeader('Content-Length',b.length);res.end(b)
 }catch{res.writeHead(404);res.end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
 const base='http://127.0.0.1:'+server.address().port,launch={headless:true};
 if(process.env.EC_CHROMIUM_PATH){launch.executablePath=process.env.EC_CHROMIUM_PATH;launch.args=process.env.EC_CHROMIUM_ARGS?JSON.parse(process.env.EC_CHROMIUM_ARGS):['--no-sandbox','--disable-dev-shm-usage']}
 browser=await chromium.launch(launch);const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const fit=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),n=t=>Number(String(t).replace(/\D/g,''));
 const goto=async p=>{await page.goto(base+p);await page.locator('[data-test-row]').first().waitFor({timeout:45000})};
 const selectMode=m=>page.locator('[data-mode="'+m+'"]').click();
 const card=(exam,part)=>page.locator('[data-exam="'+exam+'"][data-part-card="'+part+'"]');
 await goto(links.catalog);
 assert.ok(await fit(),'mobile no horizontal overflow');assert.equal(await page.locator('[data-test-row]').count(),Math.min(10,data.exams.length));
 assert.equal(n(await page.locator('#total-exams').innerText()),data.exams.length);
 assert.equal(n(await page.locator('#total-recordings').innerText()),recordings);
 assert.equal(n(await page.locator('#total-cues').innerText()),cues);
 assert.equal(n(await page.locator('#total-questions').innerText()),questions);
 assert.equal(await card('LR01',1).getAttribute('data-recordings'),String(data.exams[0].parts['1'].flatMap(g=>g.lines).filter(l=>l.mp3).length));
 assert.equal(await card('LR01',3).getAttribute('data-cues'),String(p3.flatMap(g=>g.lines).reduce((a,l)=>a+l.cues,0)));
 // Existing local progress is read, not rewritten. A split cue does not complete its original MP3.
 const savedRecord={groups:{[p3[0].id]:{done:true}},lines:{[full.id]:{done:true},'unknown-line':{done:true}}},savedCues={[cue.id+':sentence:1']:{done:true},'unknown-cue':{done:true}};
 await page.evaluate(({R,C,savedRecord,savedCues})=>{localStorage.setItem(R,JSON.stringify(savedRecord));localStorage.setItem(C,JSON.stringify(savedCues))},{R,C,savedRecord,savedCues});
 await page.reload();await card('LR01',3).waitFor();
 assert.equal(n(await page.locator('#recording-progress').innerText()),1);
 assert.equal(n(await page.locator('#cue-progress').innerText()),1);
 assert.equal(await card('LR01',3).locator('progress').getAttribute('value'),'1');
 await page.locator('#next-page').click();assert.ok(await page.locator('[data-test-row="'+data.exams[10].id+'"]').isVisible());
 assert.match(await page.locator('#page-number').innerText(),/2/);
 await page.locator('#collection').selectOption('11');assert.ok(await page.locator('[data-test-row="'+data.exams[10].id+'"]').isVisible());
 assert.equal(await page.locator('[data-test-row="LR01"]').count(),0);
 await page.locator('#collection').selectOption('all');
 const last=data.exams.at(-1).id;await page.locator('#query').fill(last);
 assert.equal(await page.locator('[data-test-row]').count(),1);assert.ok(await page.locator('[data-test-row="'+last+'"]').isVisible());
 await page.locator('#query').fill('Test 1');await page.locator('[data-part="3"]').click();
 assert.ok(await card('LR01',3).isVisible());assert.equal(await card('LR01',1).count(),0);
 await page.locator('#progress-filter').selectOption('active');assert.equal(await page.locator('.listening-card').count(),1);
 await page.locator('#progress-filter').selectOption('all');await selectMode('check');
 assert.match(await card('LR01',3).locator('[data-main-link]').getAttribute('href'),/mode=check.*segment=full/);
 assert.match(await card('LR01',3).locator('[data-cue-link]').getAttribute('href'),/mode=check.*segment=sentence.*cue=2/);
 if(process.env.EC_CATALOG_SCREENSHOT)await page.screenshot({path:process.env.EC_CATALOG_SCREENSHOT,fullPage:true});
 const catalogURL=page.url();
 // Travel from the new card into the actual guided focus player via the same study URL.
 await card('LR01',3).locator('[data-cue-link]').click();
 await page.locator('#cue-clock').waitFor({timeout:45000});assert.match(page.url(),/mode=check.*segment=sentence.*cue=2/);
 assert.ok(await page.locator('#focus-main-play').isVisible());assert.ok(await fit(),'focus player fits mobile');
 // Navigating in/out doesn't write progress on its own.
 assert.deepEqual(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),R),savedRecord);
 assert.deepEqual(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),C),savedCues);
 await page.goto(catalogURL);await card('LR01',3).waitFor();
 await selectMode('questions');assert.equal(await card('LR01',3).locator('progress').getAttribute('value'),String(p3[0].questions));
 assert.match(await card('LR01',3).locator('[data-main-link]').getAttribute('href'),/mode=questions/);
 await card('LR01',3).locator('[data-main-link]').click();await page.locator('.question').first().waitFor({timeout:45000});assert.match(page.url(),/mode=questions/);
 await page.goto(base+links.catalog+'?part=4');await card('LR01',4).waitFor();await page.setViewportSize({width:1280,height:900});assert.ok(await fit());assert.equal(await card('LR01',1).count(),0);
 await page.locator('#themeButton').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
 await page.locator('#themeButton').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'light');
 assert.deepEqual(errors,[]);
 console.log('PASS Listening catalog: '+data.exams.length+' exams, '+recordings+' actual MP3 rows, '+cues+' split cues, '+questions+' questions; dynamic filters, pagination, full/cue/question progress separation, direct player links, desktop/mobile.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
