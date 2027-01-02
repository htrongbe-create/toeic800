const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const root=path.resolve(process.argv[2]),types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.jpg':'image/jpeg','.png':'image/png'};
const server=http.createServer(async(req,res)=>{try{let u=new URL(req.url,'http://localhost'),p=path.resolve(root,'.'+decodeURIComponent(u.pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}catch{res.writeHead(404);res.end()}});
async function snapshot(page){return page.evaluate(()=>Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)])))}
async function compareMini(p,kind){
 const loc=p.locator('.ec700-mini[data-mini-kind="'+kind+'"]').first();await loc.waitFor();
 const inp=loc.locator('input'),out=loc.locator('.ec700-mini-feedback');assert.equal(await out.innerText(),'');
 await loc.locator('[data-mini-check]').click();assert.match(await out.innerText(),/hãy thử nhập/);
 await inp.fill('not the sample');await loc.locator('[data-mini-check]').click();
 assert.match(await out.innerText(),kind==='translate'?/Bản dịch khác vẫn có thể đúng/:/Chưa khớp từ mẫu/);
 await loc.locator('[data-mini-clear]').click();assert.equal(await inp.inputValue(),'');assert.equal(await out.innerText(),'');
 const ans=await loc.getAttribute('data-mini-answer');await inp.fill(ans);await loc.locator('[data-mini-check]').click();
 assert.match(await out.innerText(),kind==='translate'?/Câu mẫu:/ : /Chính xác/);
}
(async()=>{
 const hash=async f=>crypto.createHash('sha256').update(await fs.readFile(path.join(root,f))).digest('hex').slice(0,12);
 for(const f of ['speaking-toeic-v700.html','writing-v700.html']){
  const h=await fs.readFile(path.join(root,f),'utf8');
  for(const a of ['v700/sw-guide.js','v700/sw-guide.css'])assert.ok(h.includes('./'+a+'?v='+await hash(a)),f+' '+a);
 }
 console.log('PASS pinned Speaking/Writing guides');if(process.argv.includes('--static'))return;
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const {chromium}=require('playwright');const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(let part=1;part<=3;part++){
   await page.goto(base+'/writing-v700.html?part='+part);await page.getByRole('button',{name:/Luyện ngay/}).first().click();
   const guide=page.getByRole('region',{name:'Hướng dẫn Viết'});await guide.waitFor();
   const answer=page.getByRole('textbox',{name:'Bài viết tiếng Anh'});await answer.fill('My personal draft should remain exactly as written.');
   await page.waitForFunction(()=>Object.keys(localStorage).some(k=>(localStorage.getItem(k)||'').includes('My personal draft should remain exactly')),{},{timeout:10000});
   const first=await snapshot(page);
   await guide.getByText('4. Điền từ · luyện mẫu câu',{exact:true}).click();await compareMini(page,'cloze');
   await guide.getByText('5. Dịch câu · đối chiếu mẫu',{exact:true}).click();await compareMini(page,'translate');
   assert.equal(await answer.inputValue(),'My personal draft should remain exactly as written.');
   assert.deepEqual(await snapshot(page),first,'Mini drills must not alter attempt or draft storage');
   assert.ok(await guide.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   if(part===2){
    await page.getByRole('button',{name:'Kiểm tra bài viết'}).click();const basket=page.locator('.ec700-sw-basket');await basket.waitFor({timeout:45000});
    const n=await page.locator('[data-ec700-sw-basket-term]').count();assert.ok(n>0);
    const firstBtn=page.locator('[data-ec700-sw-basket-term]').first(),term=await firstBtn.getAttribute('data-ec700-sw-basket-term');await firstBtn.click();
    const v=await page.evaluate(k=>JSON.parse(localStorage.getItem('ec-v700-dict-words-v1'))[k],term);assert.ok(v.vi&&v.term&&v.exam==='Writing');
    await basket.getByRole('button',{name:/Thêm tất cả/}).click();
    const all=await page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v700-dict-words-v1')));assert.equal(Object.keys(all).length,n);assert.deepEqual(all[term],v);
   }
  }
  await page.goto(base+'/speaking-toeic-v700.html?part=2');await page.getByRole('button',{name:'Luyện ngay'}).first().click();
  assert.equal(await page.locator('.ec700-mini').count(),0);await page.getByRole('button',{name:'Xem mẫu & tiêu chí'}).click();
  await page.locator('.ec700-sw-basket').waitFor({timeout:45000});assert.ok(await page.locator('[data-ec700-sw-basket-term]').count()>0);
  const section=page.locator('.ec700-review');await section.getByText('Luyện nhớ câu mẫu · điền từ rồi nói lại',{exact:true}).click();
  const first=await snapshot(page);await compareMini(page,'cloze');assert.deepEqual(await snapshot(page),first);
  assert.deepEqual(errors,[]);console.log('PASS actual Writing Parts 1–3 cloze/translation and Speaking sample recall without altering response/history');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
