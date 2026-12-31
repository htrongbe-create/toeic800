const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const root=path.resolve(process.argv[2]),types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp'};
(async()=>{
const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p);res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(b)}catch{res.writeHead(404);res.end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 const base='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const goto=p=>page.goto(base+p,{waitUntil:'domcontentloaded'});
 const heading=n=>page.getByRole('heading',{name:n,exact:true});
 const fit=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
 await goto('/index.html');await heading('Hôm nay học gì?').waitFor();assert.ok((new URL(page.url())).pathname.endsWith('/v700/index.html'));
 await goto('/v600/index.html?section=speaking');await heading('Speaking · Part 1–5').waitFor();assert.equal(new URL(page.url()).hash,'#speaking');
 await goto('/v600/index.html?section=settings');await heading('Thư viện toàn bộ').waitFor();assert.equal(await page.locator('#libGroup').inputValue(),'settings');
 // Reading and Listening from the original authorized bank.
 await goto('/v201/v700.html?skill=listening&exam=LR24&part=2&mode=questions&group=1');await heading('LR24 · Part 2').waitFor({timeout:30000});
 assert.equal(await page.locator('.v700-translation').count(),0);
 await page.locator('input[type=radio]').nth(1).check();await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();
 await page.locator('.answer-note').first().waitFor();
 assert.ok((await page.locator('.answer-note').first().innerText()).includes('Giải thích'));
 assert.ok(await page.locator('.v700-translation').first().count());
 await page.locator('#v700-bilingual').click();assert.ok(await page.locator('.v700-source-vi').first().isVisible());
 const scope=await page.locator('.ec-glossary table').first().evaluate(t=>({p:t.parentElement.clientWidth,w:t.clientWidth,first:t.querySelector('tbody tr').firstElementChild.clientWidth,display:getComputedStyle(t).display,wordBreak:getComputedStyle(t.querySelector('tbody tr').firstElementChild).wordBreak}));
 assert.equal(scope.display,'block');assert.equal(scope.wordBreak,'normal');assert.ok(scope.w<=scope.p+1&&scope.first>=scope.w-2);assert.ok(await fit());
 const getReview=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v700-review-v1')||'{}'));
 assert.ok(Object.values(await getReview()).some(x=>x.part===2&&x.wrong));
 await goto('/v201/v700.html?skill=listening&review=1');await page.locator('.v700-review-panel[open]').waitFor({timeout:30000});
 const review=page.locator('.v700-review-panel a[href*="LR24"]').first();await review.click();await heading('LR24 · Part 2').waitFor({timeout:30000});
 await page.locator('input[type=radio]').first().check();await page.getByRole('button',{name:'Kiểm tra đáp án'}).click();assert.ok(!Object.values(await getReview()).some(x=>x.part===2&&x.wrong));
 await goto('/v201/v700.html?skill=listening&exam=LR24&part=2&mode=dictation&group=1&line=1');await page.locator('#hint-one').waitFor({timeout:30000});await page.locator('#hint-one').click();assert.match(await page.locator('#v700-hint-result').innerText(),/Từ đã lật/);
 await goto('/v201/v700.html?skill=listening&exam=LR24&part=2&mode=check&group=1&line=1');await page.locator('#reveal-one').waitFor({timeout:30000});await page.locator('#reveal-one').click();
 await goto('/v201/v700.html?skill=reading&exam=LR24&part=7&mode=questions&group=1');await heading('LR24 · Part 7').waitFor({timeout:30000});await page.locator('[data-v700-review]').first().click();assert.ok(Object.values(await getReview()).some(x=>x.part===7&&x.marked));
 await page.reload();await page.locator('[data-v700-review][aria-pressed=true]').first().waitFor({timeout:30000});
 // Supplemental Reading: independent IDs, no solution leakage, all 20 check correctly.
 await goto('/v700/mini-reading.html');await heading('Reading · Mini-test 01').waitFor();
 assert.equal(await page.locator('.solution').count(),0);
 const q=JSON.parse(await page.locator('#dataset').textContent()).questions;assert.equal(q.length,20);
 await page.locator('input[name=choice]').nth((q[0].correct+1)%4).check();await page.locator('#submit').click();assert.match(await page.locator('.outcome').innerText(),/Chưa đúng/);assert.equal(await page.locator('.reason').count(),4);assert.ok(await fit());
 await page.locator('#retry').click();assert.equal(await page.locator('.solution').count(),0);
 for(let i=0;i<q.length;i++){if(i)await page.locator('#nav button[data-i="'+i+'"]').click();await page.locator('input[name=choice]').nth(q[i].correct).check();await page.locator('#submit').click();assert.match(await page.locator('.outcome').innerText(),/Chính xác/)}
 assert.match(await page.locator('#stats').innerText(),/20\/20 đã làm/);await page.reload();assert.match(await page.locator('#stats').innerText(),/20\/20 đã làm/);assert.ok(await fit());
 // Supplemental Listening has 50 original MP3s validated in installer.
 await goto('/v700/mini-listening.html');await heading('Listening Part 2 · Luyện phản xạ').waitFor();
 const qs=await page.evaluate(()=>window.MINI_LISTENING);assert.equal(qs.length,10);const ids=qs.map(q=>q.id),keys=qs.map(q=>q.correct);assert.equal(new Set(ids).size,10);assert.ok(!keys.slice(0,9).every((v,i)=>v===keys[i%3]));assert.ok([0,1,2].every(k=>keys.filter(x=>x===k).length>=3));assert.equal(await page.locator('#solution').innerText(),'');
 await page.locator('#audio').evaluate(async a=>{await new Promise((resolve,reject)=>{a.addEventListener('loadedmetadata',resolve,{once:true});a.addEventListener('error',()=>reject(Error('MP3 load failed')),{once:true});a.load();setTimeout(()=>reject(Error('MP3 timeout')),12000)})});
 assert.ok(await page.locator('#audio').evaluate(a=>a.duration>5));
 await page.locator('input[name=option]').nth((qs[0].correct+1)%3).check();await page.locator('#check').click();assert.match(await page.locator('.result').innerText(),/Chưa đúng/);assert.equal(await page.locator('.reason').count(),3);assert.ok(await fit());
 await page.locator('#review-mode').click();assert.match(await page.locator('#position').innerText(),/1 \/ 1/);assert.equal(await page.locator('#solution').innerText(),'');
 await page.locator('input[name=option]').nth(qs[0].correct).check();await page.locator('#check').click();assert.match(await page.locator('.result').innerText(),/Chính xác/);
 await page.locator('#all-mode').click();for(let i=1;i<qs.length;i++){await page.locator('#jump').selectOption(String(i));await page.locator('input[name=option]').nth(qs[i].correct).check();await page.locator('#check').click();assert.match(await page.locator('.result').innerText(),/Chính xác/)}
 assert.match(await page.locator('#stats').innerText(),/10\/10/);assert.ok(await fit());
 assert.deepEqual(errors,[]);console.log('PASS unified old URLs, V700 exact review/retry, mobile vocabulary, 20 original reading items, 10 original listening items & MP3 metadata.');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});

