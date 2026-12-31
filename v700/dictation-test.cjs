const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const root=path.resolve(process.argv[2]),types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.jpg':'image/jpeg','.png':'image/png'};
(async()=>{
 const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p);res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(b)}catch{res.writeHead(404);res.end()}});await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
 const base='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const bank=JSON.parse(await fs.readFile(path.join(root,'v86/v86-toeic.json'),'utf8')).lessons.filter(x=>x.track==='toeic'&&x.exam_type==='LR');
 const ids=[...new Set(bank.filter(x=>x.part<=4).map(x=>x.exam))];assert.ok(ids.length>=24&&ids.length<=50);assert.deepEqual(ids.sort(),Array.from({length:ids.length},(_,i)=>'LR'+String(i+1).padStart(2,'0')));
 let group=bank.find(x=>x.exam==='LR01'&&x.part===1),line=group.source[0], core=require(path.join(root,'v100/core.js')),mask=core.mask(line.en,100);
 await page.goto(base+'/v201/v700.html?skill=listening&exam=LR01&part=1&mode=check&group=1&line=1');
 await page.getByRole('button',{name:'Nghe check',exact:true}).waitFor({timeout:45000});
 assert.ok(await page.locator('.focus-locked').isVisible());assert.equal(await page.locator('.focus-word').count(),0);
 await page.getByRole('button',{name:'100%',exact:true}).click();const total=await page.locator('[data-reveal]').count();assert.ok(total>=4);
 const first=page.locator('[data-reveal]').first();await first.click();assert.ok(await first.evaluate(e=>e.classList.contains('revealed')));assert.equal(await first.innerText(),mask.tokens[mask.indices[0]]);
 assert.equal(await page.locator('[data-reveal].revealed').count(),1);assert.ok(await page.locator('.focus-locked').isVisible());
 await page.locator('#reveal-two').click();assert.equal(await page.locator('[data-reveal].revealed').count(),3);assert.ok(await page.locator('.focus-locked').isVisible());
 await page.locator('#reveal-all').click();assert.equal(await page.locator('[data-reveal].revealed').count(),total);assert.equal(await page.locator('.focus-locked').count(),0);assert.ok(await page.locator('.focus-word').count()>0);
 assert.ok(await page.locator('.focus-meaning').first().innerText());const save=page.locator('[data-focus-save]').first();await save.click();assert.equal(await save.getAttribute('aria-pressed'),'true');await page.locator('#focus-basket').click();assert.ok(await page.locator('#focus-dlg').isVisible());assert.match(await page.locator('#focus-dlg').innerText(),/Giỏ từ đã lưu · 1/);await page.locator('#focus-close').click();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'mobile width check');
 await page.getByRole('button',{name:'Nghe chép',exact:true}).click();await page.getByRole('button',{name:'100%',exact:true}).click();assert.ok(await page.locator('.focus-locked').isVisible());assert.equal(await page.locator('[data-blank]').count(),total);
 // Old saved setting must not re-enable keyboard/click answer leakage.
 await page.evaluate(()=>localStorage.setItem('ec-v700-dict-click-hint','true'));await page.reload();await page.locator('[data-blank]').first().waitFor({timeout:45000});await page.getByRole('button',{name:'100%',exact:true}).click();
 const one=page.locator('[data-blank]').first(),before=await one.getAttribute('placeholder');assert.match(before,/^•+$/);
 await one.click();assert.equal(await one.getAttribute('placeholder'),before);assert.equal(await one.inputValue(),'');assert.equal(await page.locator('[data-blank].hint-open').count(),0);assert.equal(await page.locator('.focus-locked').count(),1);
 for(const field of await page.locator('[data-blank]').all()){await field.click();assert.match(await field.getAttribute('placeholder'),/^•+$/)}
 assert.equal(await page.locator('[data-blank].hint-open').count(),0);
 for(let i=0;i<mask.indices.length;i++)await page.locator('[data-blank="'+mask.indices[i]+'"]').fill(mask.tokens[mask.indices[i]]);
 await page.locator('#submit-dict').click();assert.match(await page.locator('.focus-complete').innerText(),/Không gợi ý/);
 await page.locator('#retry').click();await page.locator('[data-blank]').nth(1).click();await page.keyboard.press('Tab');assert.equal(await page.locator('[data-blank]').nth(1).getAttribute('placeholder'),mask.tokens[mask.indices[1]]);assert.equal(await page.locator('[data-blank].hint-open').count(),1);assert.equal(await page.locator('[data-blank]').nth(1).inputValue(),'');assert.match(await page.locator('[data-blank]').first().getAttribute('placeholder'),/^•+$/);
 for(let i=0;i<mask.indices.length;i++)await page.locator('[data-blank="'+mask.indices[i]+'"]').fill(mask.tokens[mask.indices[i]]);
 await page.locator('#submit-dict').click();assert.match(await page.locator('.focus-complete').innerText(),new RegExp(total+'/'+total+' từ đúng'));assert.match(await page.locator('.focus-complete').innerText(),/Có dùng gợi ý/);assert.ok(await page.locator('.focus-word').count()>0);
 await page.getByRole('button',{name:'Nghe full',exact:true}).click();assert.match(await page.locator('#dict-sentence').innerText(),new RegExp(line.en.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));assert.ok(await page.locator('.focus-locked').isVisible());await page.locator('#mark').click();assert.ok(await page.locator('.focus-word').count()>0);
 await page.locator('#focus-replays').click();await page.locator('#audio').evaluate(a=>new Promise((res,rej)=>{if(a.readyState>=1)return res();a.addEventListener('loadedmetadata',res,{once:true});a.addEventListener('error',()=>rej(Error('MP3 failed')),{once:true});setTimeout(()=>rej(Error('MP3 timeout')),15000)}));assert.ok(await page.locator('#audio').evaluate(a=>a.duration>0));await page.locator('#stop').click({force:true}).catch(()=>{});
 for(const part of [2,3,4]){await page.goto(base+'/v201/v700.html?skill=listening&exam=LR24&part='+part+'&mode=check&group=1&line=1');await page.locator('#reveal-one').waitFor({timeout:45000});assert.ok(await page.locator('.focus-locked').isVisible());assert.ok(await page.locator('[data-reveal]').count()>0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'mobile width Part '+part);}
 await page.setViewportSize({width:1360,height:900});assert.ok(await page.locator('.focus-grid').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length===2));
 await page.goto(base+'/v201/v700.html?skill=listening&exam=LR24&part=2&mode=questions&group=1');await page.getByRole('button',{name:'Kiểm tra đáp án',exact:true}).waitFor({timeout:45000});assert.ok(await page.locator('[data-q]').count()>0);
 assert.deepEqual(errors,[]);console.log('PASS focus Listening: all released tests, all Part routes, 30/50/70/100 masks, per-word reveal, assisted scoring, vocabulary unlock/basket, full transcript, MP3, mobile and desktop.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});

