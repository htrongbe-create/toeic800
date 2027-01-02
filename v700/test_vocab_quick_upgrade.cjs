const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),vm=require('node:vm');
const root=path.resolve(process.argv[2]);
const unit=require('./vocab-topics.js');
const fixture=[{term:'reimburse',audioUS:'voice.mp3'},{term:'hello'}];
assert.equal(unit.gradeTyped(fixture[0],' REIMBURSE  '),true);
assert.equal(unit.gradeTyped(fixture[0],'reemburse'),false);
assert.equal(unit.gradeTyped(fixture[0],''),false);
assert.equal(unit.gradeTyped({term:'hands-on'},'hands‑on'),true);
assert.equal(unit.gradeTyped({term:'hands-on'},'handson'),false);
assert.deepEqual(unit.makeRound(fixture,10,'en',()=>.5,'listen').items,[fixture[0]]);
assert.equal(unit.makeRound(fixture,10,'en',()=>.5,'type').direction,'vi');
const types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.jpg':'image/jpeg','.bin':'application/octet-stream'};
const server=http.createServer(async(req,res)=>{try{let u=new URL(req.url,'http://localhost');let p=path.resolve(root,'.'+decodeURIComponent(u.pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}catch{res.writeHead(404);res.end()}});
async function wordRect(loc,word){
 await loc.scrollIntoViewIfNeeded();
 return loc.evaluate((e,w)=>{const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let n;while(n=walker.nextNode()){let i=n.textContent.toLowerCase().indexOf(w.toLowerCase());if(i<0)continue;let r=document.createRange();r.setStart(n,i);r.setEnd(n,i+w.length);let q=r.getBoundingClientRect();if(q.width&&q.height)return {x:q.x+q.width/2,y:q.y+q.height/2,left:q.left,top:q.top,right:q.right,bottom:q.bottom}}throw Error('Visible test target not found: '+w)},word);
}
async function checkQuick(page,word,meaning,rect){
 const card=page.locator('#ec700-quick:not([hidden])');await card.waitFor({timeout:45000});
 await page.waitForFunction(w=>document.querySelector('#ec700q-title')?.textContent.toLowerCase()===w.toLowerCase(),word,{timeout:45000});
 assert.equal((await page.locator('#ec700q-title').innerText()).toLowerCase(),word.toLowerCase());
 await card.getByText(meaning,{exact:false}).first().waitFor({timeout:45000});
 await page.locator('#ec700q-actions').waitFor({timeout:45000});
 if(await page.locator('#ec700q-sense').count()){const value=await page.locator('#ec700q-sense option').filter({hasText:meaning}).first().getAttribute('value');await page.locator('#ec700q-sense').selectOption(value)}
 await page.locator('#ec700q-actions > .ec700vs-actions [data-vocab-say="en-US"]').waitFor({timeout:45000});
 const b=await card.evaluate(e=>{let r=e.getBoundingClientRect();return {x:r.x,y:r.y,bottom:r.bottom,right:r.right,w:r.width,height:r.height,vw:innerWidth,vh:innerHeight,scroll:e.scrollWidth,client:e.clientWidth}});
 assert.ok(b.w<=305&&b.x>=0&&b.y>=0&&b.right<=b.vw+1&&b.bottom<=b.vh+1&&b.scroll<=b.client+1,JSON.stringify(b));
 assert.ok(b.bottom<=rect.top+1||b.y>=rect.bottom-1,'Compact card must sit by, not over, selected word '+JSON.stringify({b,rect}));
 return card;
}
const keys=['ec-v27-state','ec-v700-dict-words-v1','ec-v201-exam-drill-v1'];
const snapshot=page=>page.evaluate(ks=>Object.fromEntries(ks.map(k=>[k,localStorage.getItem(k)])),keys);
(async()=>{
 const data=JSON.parse(await fs.readFile(path.join(root,'v700/vocab-topics-data.json'),'utf8'));assert.equal(data.count,3420);
 const search=await fs.readFile(path.join(root,'v700/vocab-search.js'),'utf8'),assist=await fs.readFile(path.join(root,'v260/assist.js'),'utf8'),topics=await fs.readFile(path.join(root,'v700/vocab-topics.html'),'utf8');
 assert.ok(search.includes('Tra đầy đủ · thêm từ')&&search.includes('https://dauenglish.com/vocabulary/hoc'));
 assert.ok(assist.includes('ec700-one-tap-study')&&topics.includes('data-full-vocab')&&!topics.includes('__ASSIST_HASH__'));
 const hash=require('node:crypto').createHash('sha256').update(assist).digest('hex').slice(0,12);assert.ok(topics.includes('../v260/assist.js?v='+hash));
 console.log('PASS compact vocabulary source pins, exact typing and recorded-audio selection');
 if(process.argv.includes('--static'))return;
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;const {chromium}=require('playwright');let browser;
 try{
  browser=await chromium.launch({headless:true});const errors=[],reqs=[];
  const desk=await browser.newPage({viewport:{width:1280,height:900}});
  const monitor=p=>{p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>reqs.push(r.url()))};monitor(desk);
  let url=base+'/v201/v700.html?skill=reading&exam=LR33&part=5&mode=questions&group=1';await desk.goto(url);
  const h=desk.getByRole('heading',{name:/The committee considered/});await h.waitFor({timeout:45000});let initial=await snapshot(desk);
  let r=await wordRect(h,'committee');await desk.mouse.click(r.x,r.y);await checkQuick(desk,'committee','ủy ban',r);
  assert.equal(await desk.locator('input[type=radio]:checked').count(),0);
  await desk.locator('#ec700q-more').click();await desk.locator('#ec700-vocab-search[open]').waitFor({timeout:45000});assert.equal(await desk.locator('#ec700vs-input').inputValue(),'committee');
  await desk.locator('#ec700vs-close').click();assert.deepEqual(await snapshot(desk),initial);
  const option=desk.getByRole('radio',{name:'D. feasibility'});await option.check();assert.equal(await option.isChecked(),true);assert.equal(await desk.locator('#ec700-quick:not([hidden])').count(),0);

  assert.equal(await desk.locator('.ec700-recommend').count(),0,'Suggested words should not appear before checking');
  await desk.getByRole('button',{name:/Kiểm tra/}).first().click();
  const rec=desk.locator('.ec700-recommend').first();await rec.waitFor({timeout:45000});
  const fe=rec.locator('[data-ec700-add="feasibility"]');await fe.waitFor();await fe.click();
  const saved=await desk.evaluate(()=>JSON.parse(localStorage.getItem('ec-v700-dict-words-v1')).feasibility);
  assert.match(saved.vi,/khả thi/);assert.match(saved.pos,/n/i);assert.equal(saved.exam,'LR33');assert.equal(saved.part,5);
  const n=await rec.locator('[data-ec700-add]').count();assert.ok(n>1);
  await rec.getByRole('button',{name:/Thêm tất cả/}).click();
  const basket=await desk.evaluate(()=>JSON.parse(localStorage.getItem('ec-v700-dict-words-v1')));
  assert.equal(Object.keys(basket).length,n);assert.deepEqual(basket.feasibility,saved);assert.ok(await rec.getByRole('button',{name:/Thêm tất cả/}).isDisabled());
  await rec.getByRole('button',{name:'Chi tiết',exact:true}).first().click();await desk.locator('#ec700-quick:not([hidden])').waitFor({timeout:45000});await desk.locator('#ec700q-close').click();
  console.log('PASS after-grade recommended vocabulary, one/bulk exact-sense saves, no overwrite and details');
  const phone=await browser.newPage({viewport:{width:320,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:2});monitor(phone);
  await phone.goto(base+'/v201/v700.html?skill=reading&exam=LR01&part=5&mode=questions&group=1');
  const h2=phone.getByRole('heading',{name:/workshop/i}).first();await h2.waitFor({timeout:45000});await h2.evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest'}));r=await wordRect(h2,'workshop');
  await phone.evaluate(()=>{window.__tapTrace=[];for(const name of ['pointerdown','pointerup','touchstart','touchend','click'])document.addEventListener(name,e=>{const t=e.changedTouches?.[0]||e;const target=e.target;window.__tapTrace.push({name,x:t.clientX,y:t.clientY,detail:e.detail,button:e.button,target:target?.outerHTML?.slice(0,300),sel:getSelection()?.toString()});},true)});
  console.log('Mobile tap geometry',JSON.stringify(await phone.evaluate(r=>({r,hit:document.elementFromPoint(r.x,r.y)?.outerHTML?.slice(0,300),view:{w:innerWidth,h:innerHeight,scrollY,visual:visualViewport?.height}}),r)));
  await phone.touchscreen.tap(r.x,r.y);let q;try{q=await checkQuick(phone,'workshop','hội thảo thực hành',r)}catch(err){console.error('Mobile tap trace',JSON.stringify(await phone.evaluate(()=>({events:window.__tapTrace,quick:document.querySelector('#ec700-quick')?.outerHTML?.slice(0,500)}))));throw err}
  const targets=await q.locator('#ec700q-close,#ec700q-more,#ec700q-actions>.ec700vs-actions button').evaluateAll(xs=>xs.map(x=>x.getBoundingClientRect().height));assert.ok(targets.every(h=>h>=43));await phone.locator('#ec700q-close').click();
  assert.equal(await phone.locator('input[type=radio]:checked').count(),0);
  assert.equal(await phone.locator('#ec700-quick:not([hidden])').count(),0);

  const extra=await browser.newPage({viewport:{width:390,height:844}});monitor(extra);
  await extra.goto(base+'/v700/grammar-practice.html');
  await extra.waitForFunction(()=>!document.querySelector('#start-round').disabled&&document.querySelector('#stat-total').textContent!=='—',{},{timeout:45000});
  await extra.locator('#start-round').click();await extra.locator('#practice .question').waitFor({timeout:45000});
  assert.equal(await extra.locator('.ec700-recommend').count(),0);
  await extra.locator('#practice [data-answer]').first().click();
  const gr=extra.locator('.ec700-recommend');await gr.waitFor({timeout:45000});await gr.getByRole('button',{name:/Thêm tất cả/}).click();
  assert.match(await gr.locator('.ec700-rec-status').innerText(),/Đã thêm/);
  await extra.goto(base+'/v201/v700.html?skill=listening&exam=LR50&part=4&mode=full&group=1');
  await extra.locator('main [data-ec240-word="contractors"]').first().waitFor({timeout:45000});
  await extra.locator('.ec700-recommend').first().waitFor({timeout:45000});
  await extra.locator('.ec700-recommend [data-ec700-add]:not([disabled])').first().click();
  assert.match(await extra.locator('.ec700-rec-status').first().innerText(),/Đã thêm/);
  console.log('PASS grammar recommendations unlock after answer and full-listening recommendations save');
  await extra.close();
  // Explicit noun/verb choice, conflict without overwriting a due card, and
  // saved-sense audio dispatch into basket study (synthetic path, never fetched).
  const sp=await browser.newPage({viewport:{width:390,height:844}});monitor(sp);
  const verbCard={term:'produce',vi:'sản xuất',pos:'v.',due:1337,level:2,audioUS:'../fixture-verb.mp3'};
  await sp.addInitScript(v=>{if(!localStorage.getItem('ec-v27-state'))localStorage.setItem('ec-v27-state',JSON.stringify({cards:{produce:v},events:[]}))},verbCard);
  await sp.goto(base+'/v201/v700.html?skill=reading&exam=LR01&part=7&mode=questions&group=9');
  const produce=sp.locator('main [data-ec240-word="produce"]').first();await produce.waitFor({timeout:45000});await produce.click();
  const picker=sp.locator('#ec700q-sense');await picker.waitFor({timeout:45000});
  assert.equal(await sp.locator('#ec700q-actions [data-vocab-save]').count(),0);
  const noun=await picker.locator('option').filter({hasText:/rau quả/}).first().getAttribute('value');await picker.selectOption(noun);
  await sp.locator('#ec700q-actions [data-vocab-save="'+noun+'"]').click();
  await sp.waitForFunction(()=>document.querySelector('#ec700q-status')?.textContent.includes('nghĩa khác')&&document.querySelector('#ec700q-status')?.textContent.includes('Không ghi đè'));
  assert.deepEqual(await sp.evaluate(()=>JSON.parse(localStorage.getItem('ec-v27-state')).cards.produce),verbCard);
  await sp.locator('#ec700q-actions [data-vocab-basket="'+noun+'"]').click();await sp.waitForFunction(()=>document.querySelector('#ec700q-status')?.textContent.includes('Đã thêm vào giỏ'));
  const savedN=await sp.evaluate(()=>JSON.parse(localStorage.getItem('ec-v700-dict-words-v1')).produce);
  assert.match(savedN.pos,/^n/i);assert.match(savedN.vi,/rau quả/);
  await sp.evaluate(()=>{const k='ec-v700-dict-words-v1',b=JSON.parse(localStorage.getItem(k));b.produce.audioUS='../fixture-noun.mp3';localStorage.setItem(k,JSON.stringify(b))});
  await sp.goto(base+'/v700/vocab-study.html?scope=basket');await sp.locator('#reveal').waitFor({timeout:45000});
  await sp.locator('#reveal').click();assert.match(await sp.locator('#practice').innerText(),/rau quả/);assert.match(await sp.locator('#practice').innerText(),/nghĩa khác/);assert.equal(await sp.locator('[data-rating]').count(),0);
  await sp.evaluate(()=>{window.__capturedSenseAudio=null;window.EC240Dictionary.say=(v,lang)=>{window.__capturedSenseAudio={term:v.term,vi:v.vi,pos:v.pos,audio:v.audioUS,lang}}});
  await sp.locator('#say-us').click();const spoken=await sp.evaluate(()=>window.__capturedSenseAudio);assert.ok(spoken&&spoken.audio==='../fixture-noun.mp3'&&/^n/i.test(spoken.pos)&&spoken.vi.includes('rau quả')&&spoken.lang==='en-US');
  assert.deepEqual(await sp.evaluate(()=>JSON.parse(localStorage.getItem('ec-v27-state')).cards.produce),verbCard);await sp.close();
  await desk.goto(base+'/v700/vocab-topics.html');await desk.locator('#search').waitFor({timeout:45000});
  const row=data.rows.find(x=>x.term.toLowerCase()==='invoice'&&x.example&&/\binvoice\b/i.test(x.example))||data.rows.find(x=>/^[a-z]{5,12}$/i.test(x.term)&&x.example&&x.example.toLowerCase().split(/\W+/).includes(x.term.toLowerCase()));
  assert.ok(row);await desk.locator('#search').fill(row.term);
  const exact=desk.locator('#list .word').filter({has:desk.locator('.term').filter({hasText:new RegExp('^'+row.term+'$','i')})}).first();await exact.locator('details>summary').click();
  const example=exact.locator('[data-vocab-tap]');await example.waitFor();r=await wordRect(example,row.term);await desk.mouse.click(r.x,r.y);
  await desk.locator('#ec700-quick:not([hidden])').waitFor({timeout:45000});assert.equal((await desk.locator('#ec700q-title').innerText()).toLowerCase(),row.term.toLowerCase());await desk.locator('#ec700q-close').click();
  await desk.locator('#search').fill('revised');await desk.locator('#detailFilter').selectOption('audio');
  await desk.waitForFunction(()=>document.querySelector('#selection').textContent.startsWith('1 mục phù hợp'));
  initial=await snapshot(desk);
  await desk.locator('#mode').selectOption('type');await desk.locator('#start').click();
  assert.ok(!(await desk.locator('#practice').innerText()).includes('revised'));await desk.locator('#typed-word').fill('revisd');await desk.getByRole('button',{name:'Kiểm tra từ'}).click();
  assert.match(await desk.locator('#practice').innerText(),/Chưa khớp mục từ/);await desk.locator('#typing-next').click();
  assert.match(await desk.locator('#practice').innerText(),/0\/1 câu đúng/);
  await desk.locator('#retry-wrong').click();await desk.locator('#typed-word').fill(' Revised ');await desk.getByRole('button',{name:'Kiểm tra từ'}).click();assert.match(await desk.locator('#practice').innerText(),/Chính xác/);await desk.locator('#typing-next').click();assert.match(await desk.locator('#practice').innerText(),/1\/1 câu đúng/);
  await desk.locator('#cancel-round').click();await desk.locator('#mode').selectOption('listen');await desk.locator('#start').click();
  assert.ok(!(await desk.locator('#practice').innerText()).includes('revised'));
  const target=data.rows.find(x=>x.term==='revised');assert.ok(target.audioUS);
  const requested=desk.waitForResponse(x=>x.url().endsWith('/'+target.audioUS)&&x.ok(),{timeout:45000});
  await desk.locator('#practice').getByRole('button',{name:/MP3 US/}).click();await requested;
  await desk.waitForFunction(()=>document.querySelector('#notice')?.textContent.includes('Đang phát MP3 US'),{},{timeout:45000});
  await desk.locator('#typed-word').fill('revised');await desk.getByRole('button',{name:'Kiểm tra từ'}).click();await desk.locator('#typing-next').click();
  assert.match(await desk.locator('#practice').innerText(),/1\/1 câu đúng/);
  assert.deepEqual(await snapshot(desk),initial);assert.deepEqual(errors,[]);assert.ok(reqs.every(u=>u.startsWith(base+'/')),'No external dictionary requests');
  console.log('PASS actual compact desktop/mobile taps, normal answer click, topic example, full dictionary, typed retry, recorded listening and no study history write');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
