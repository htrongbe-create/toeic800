/* Source-bound vocabulary unit/VM + real Chromium mobile/desktop gate. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const T=require('./vocab-topics.js'),site=path.resolve(process.argv[2]),data=JSON.parse(fs.readFileSync(path.join(site,'v700/vocab-topics-data.json'),'utf8')),reg=T.registry(data);
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
assert.equal(data.dictionarySha,sha(path.join(site,'v700/vocab-search-index.json')));
assert.equal(reg.rows.length,3420);assert.equal(reg.families.size,14);assert.equal(reg.topics.size,25);
const invoice=reg.byKey.get('invoice'),recruit=reg.byKey.get('recruit');assert.ok(invoice&&recruit);assert.match(invoice.vi,/hóa đơn/);
const fin=T.filter(reg,{family:'finance'});assert.equal(fin.length,reg.families.get('finance').count);
assert.ok(T.filter(reg,{family:'finance',search:'hoa don'}).some(r=>r.key==='invoice'));
assert.ok(T.filter(reg,{letter:'i'}).every(r=>r.term.startsWith('i')));
assert.ok(T.filter(reg,{detail:'bilingual'}).every(r=>r.example&&r.exampleVi));
assert.ok(T.filter(reg,{detail:'family'}).every(r=>r.family.length));
const now=Date.now(),oldCard={id:'invoice',term:'invoice',vi:invoice.vi,pos:invoice.pos,due:now-5000,level:2,reviews:8,lapses:1,last:now-86400000,custom:'preserve'};
const otherCard={term:'old-only',vi:'dữ liệu cũ',due:now+123,level:4,reviews:3,lapses:0};
const old={invoice:oldCard,'old only':otherCard},oldBasket={'old term':{term:'old term',vi:'giữ nguyên',exam:'LR01',part:2,lineId:'s1'}};
assert.deepEqual(T.filter(reg,{scope:'due'},old,oldBasket,now).map(r=>r.key),['invoice']);
assert.equal(T.filter(reg,{scope:'due'},{invoice:{...oldCard,vi:'nghĩa khác'}},oldBasket,now).length,0);
assert.equal(T.addBasket({'invoice':{term:'invoice',vi:'nghĩa cũ'}},invoice),null);
const nb=T.addBasket(oldBasket,recruit);assert.equal(nb.recruit.term,'recruit');assert.equal(nb.recruit.vi,recruit.vi);assert.deepEqual(nb['old term'],oldBasket['old term']);assert.equal(T.addBasket(nb,recruit),null);
const r=T.makeRound(fin,10,'vi',()=>.417);assert.equal(r.items.length,10);assert.equal(new Set(r.items.map(x=>x.key)).size,10);
assert.equal(T.scoreRound(r,true),false);r.revealed=true;assert.equal(T.scoreRound(r,true),true);r.revealed=true;assert.equal(T.scoreRound(r,false),true);assert.equal(r.correct,1);assert.equal(r.total,2);assert.equal(r.wrong.length,1);
// Verified, distinct source meanings only; one exact correct choice.
for(const family of reg.families.keys()){
 const pool=T.filter(reg,{family});
 for(const item of pool.slice(0,2)){
  const opts=T.quizOptions(item,[...pool,...reg.rows],()=>.413);
  assert.equal(opts.length,4);assert.equal(new Set(opts).size,4);
  assert.equal(opts.filter(x=>x===item.vi).length,1);
  assert.ok(opts.every(x=>reg.rows.some(r=>r.vi===x)));
 }
}
const seed={'ec-v27-state':{version:27,cards:old,settings:{minutes:60},events:[{kind:'srs',id:'old only',time:now,date:'2026-12-31'}],plans:{custom:{done:true}}},'ec-v700-dict-words-v1':oldBasket,'ec-v700-dashboard-1':{target:800,minutes:45,days:{x:true}},'unrelated-test-key':{keep:42}};
async function unitAndVm(){
 const vm=require('node:vm'),html=fs.readFileSync(path.join(site,'v700/vocab-topics.html'),'utf8'),script=fs.readFileSync(path.join(site,'v700/vocab-topics.js'),'utf8');
 const elements=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],{innerHTML:'',textContent:'',value:'',hidden:m[1]==='content',scrollIntoView(){},querySelectorAll(){return []}}]));
 for(const [k,v] of Object.entries({scope:'all',order:'az',letter:'all',detailFilter:'all',quantity:'20',direction:'en',mode:'flash'}))elements[k].value=v;
 const storage=new Map(Object.entries(seed).map(([k,v])=>[k,JSON.stringify(v)]));
 const u={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
 const C={S:seed['ec-v27-state'],KEY:'ec-v27-state',storageOK:true};
 vm.runInNewContext(script,{document:{getElementById:k=>elements[k]||null,documentElement:{dataset:{}},addEventListener(){}},localStorage:u,EC27:C,URLSearchParams,location:{search:'',hash:''},addEventListener(){},fetch:async()=>({ok:true,json:async()=>data}),console});
 await new Promise(r=>setImmediate(r));assert.equal(elements.content.hidden,false);assert.equal(elements.loading.hidden,true);assert.match(elements.selection.textContent,/3[.]420/);
 assert.equal(elements.list.innerHTML.match(/class="word"/g).length,20);
 elements.family.value='finance';elements.family.onchange();assert.match(elements.selection.textContent,/Tài chính/);elements.search.value='hoa don';elements.search.oninput();assert.match(elements.list.innerHTML,/invoice/);
 assert.deepEqual(Object.fromEntries([...storage].map(([k,v])=>[k,JSON.parse(v)])),seed);
 console.log('PASS exact data, filter/search/letter/detail, due selected sense, unique rounds, additive basket, actual shipped JS initial render and no writes');
}
const types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'};
const server=http.createServer((req,res)=>{try{const u=new URL(req.url,'http://localhost'),p=path.resolve(site,'.'+decodeURIComponent(u.pathname));if(!p.startsWith(site+path.sep))throw Error('path');const b=fs.readFileSync(p);
 const h={'Content-Type':types[path.extname(p)]||'application/octet-stream','Accept-Ranges':'bytes'};
 const rr=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);if(rr){const start=+rr[1],end=Math.min(b.length-1,rr[2]?+rr[2]:b.length-1);if(start>end){res.writeHead(416);res.end();return}res.writeHead(206,{...h,'Content-Range':'bytes '+start+'-'+end+'/'+b.length,'Content-Length':end-start+1});res.end(req.method==='HEAD'?undefined:b.subarray(start,end+1))}
 else{res.writeHead(200,{...h,'Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}
 }catch{res.writeHead(404);res.end()}});
(async()=>{
 await unitAndVm();if(process.argv.includes('--unit-only'))return;
 const {chromium}=require('playwright');let browser;
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port;
 try{
  browser=await chromium.launch({headless:true,...(process.env.EC_CHROMIUM_PATH?{executablePath:process.env.EC_CHROMIUM_PATH}:{}),args:process.env.EC_CHROMIUM_ARGS?JSON.parse(process.env.EC_CHROMIUM_ARGS):[]});
  const page=await browser.newPage({viewport:{width:320,height:720}}),errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
  await page.addInitScript(s=>{if(!localStorage.getItem('topic-test-seeded')){for(const [k,v] of Object.entries(s))localStorage.setItem(k,JSON.stringify(v));localStorage.setItem('topic-test-seeded','1')}},seed);
  const saved=()=>page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,JSON.parse(localStorage.getItem(k))])),Object.keys(seed));
  const noOverflow=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1);
  const entry=k=>page.locator('#list .word').filter({has:page.locator('.term',{hasText:new RegExp('^'+k.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')+'$')})}).first();
  await page.goto(url+'/v700/index.html#vocab');await page.locator('[data-topic-vocab-link]').waitFor({timeout:45000});await page.locator('[data-topic-vocab-link]').click();await page.locator('#content').waitFor({state:'visible',timeout:45000});
  assert.match(await page.locator('#selection').innerText(),/3\.420/);assert.ok(await noOverflow());assert.deepEqual(await saved(),seed);
  await page.locator('#family').selectOption('finance');assert.match(await page.locator('#selection').innerText(),/Tài chính/);
  await page.locator('#search').fill('hoa don');const inv=entry('invoice');await inv.waitFor();assert.match(await inv.locator('.meaning').innerText(),/hóa đơn/);
  await inv.locator('summary').click();assert.ok(await inv.getByText('Nguồn học liệu',{exact:true}).isVisible());assert.ok(await inv.locator('[data-action="save-srs"]').isDisabled());assert.deepEqual(await saved(),seed);
  // Topic multiple-choice: no marked correct option or answer panel before selection,
  // hide translation list during the round; no automatic SRS or basket writes.
  await page.locator('#search').fill('invoice');await page.locator('#mode').selectOption('quiz');await page.locator('#start').click();
  const quiz=page.locator('#practice .quiz-options button');assert.equal(await quiz.count(),4);assert.equal(await page.locator('#practice .quiz-feedback').count(),0);assert.equal(await page.locator('#practice .quiz-options .correct').count(),0);assert.ok(await page.locator('#listSection').isHidden());assert.equal(await page.locator('#practice [data-action="save-srs"]').count(),0);
  const testedTerm=await page.locator('#practice .cardface strong').innerText(),expected=reg.byKey.get(testedTerm).vi,labels=await quiz.allTextContents();const wrongIndex=labels.findIndex(x=>x.replace(/^[A-D]\.\s*/,'').trim()!==expected);assert.ok(wrongIndex>=0);await quiz.nth(wrongIndex).click();assert.equal(await page.locator('#practice .quiz-options .correct').count(),1);assert.equal(await page.locator('#practice .quiz-options .wrong').count(),1);assert.match(await page.locator('#practice .quiz-feedback').innerText(),/Chưa đúng/);assert.equal(await page.locator('#practice [data-action="save-srs"]').count(),1);assert.ok(await page.locator('#practice .quiz-feedback').isVisible());assert.deepEqual(await saved(),seed);
  await page.locator('#quiz-next').click();if(await page.locator('#cancel-round').count())await page.locator('#cancel-round').click();await page.locator('#mode').selectOption('flash');assert.deepEqual(await saved(),seed);
  await page.locator('#search').fill('');await page.locator('#letter').selectOption('i');assert.ok((await page.locator('#list .term').allTextContents()).every(x=>x.startsWith('i')));
  await page.locator('#letter').selectOption('all');await page.locator('#detailFilter').selectOption('bilingual');assert.match(await page.locator('#selection').innerText(),/mục phù hợp/);
  await page.setViewportSize({width:393,height:852});assert.ok(await noOverflow());
  // Actual hub, complete dictionary, SRS navigation links remain intact.
  await page.goto(url+'/v700/vocab-study.html');await page.locator('[data-topic-vocab-link]').waitFor();await page.locator('[data-topic-vocab-link]').click();await page.locator('#content').waitFor({state:'visible'});
  await page.locator('#search').fill('recruit');const rec=entry('recruit');await rec.waitFor();await rec.locator('[data-action="save-srs"]').click();await entry('recruit').locator('[data-action="save-basket"]').click();
  const after=await saved();assert.equal(after['ec-v27-state'].cards.recruit.vi,recruit.vi);assert.equal(after['ec-v27-state'].cards.recruit.pos,recruit.pos);assert.equal(after['ec-v27-state'].cards.recruit.en,recruit.example);assert.equal(after['ec-v27-state'].cards.recruit.exampleVi,recruit.exampleVi);
  assert.deepEqual(after['ec-v27-state'].cards.invoice,oldCard);assert.deepEqual(after['ec-v27-state'].cards['old only'],otherCard);assert.deepEqual(after['ec-v27-state'].events,seed['ec-v27-state'].events);assert.deepEqual(after['ec-v700-dict-words-v1']['old term'],oldBasket['old term']);assert.equal(after['ec-v700-dict-words-v1'].recruit.vi,recruit.vi);assert.deepEqual(after['ec-v700-dashboard-1'],seed['ec-v700-dashboard-1']);assert.deepEqual(after['unrelated-test-key'],seed['unrelated-test-key']);
  await page.goto(url+'/v700/vocab-topics.html?family=finance&scope=due');await page.locator('#content').waitFor({state:'visible'});await page.locator('#start').click();await page.locator('#reveal').click();assert.match(await page.locator('#practice').innerText(),/invoice/);
  await page.locator('#practice [data-rating="good"]').click();assert.ok(await page.locator('#practice [data-rating="good"]').isDisabled());const rated=await saved();assert.equal(rated['ec-v27-state'].cards.invoice.reviews,oldCard.reviews+1);assert.ok(rated['ec-v27-state'].cards.invoice.due>now);assert.deepEqual(rated['ec-v27-state'].cards['old only'],otherCard);
  await page.locator('#right').click();assert.match(await page.locator('#practice').innerText(),/1\/1 tự nhớ đúng/);
  // Long source passages must remain collapsed by default and preserve both sides.
  const long=data.rows.find(x=>(x.example.length>500||x.exampleVi.length>500)&&T.filter(reg,{search:x.term}).findIndex(y=>y.key===x.key)<20);assert.ok(long);
  await page.goto(url+'/v700/vocab-topics.html');await page.locator('#content').waitFor({state:'visible'});await page.locator('#search').fill(long.term);const lr=entry(long.term);await lr.waitFor();await lr.locator('summary').first().click();
  const ld=lr.locator('details.long-example');assert.ok(await ld.isVisible());assert.equal(await ld.getAttribute('open'),null);assert.ok(await ld.locator('.source-passage').isHidden());await ld.locator('summary').click();assert.ok(await ld.locator('.source-passage').isVisible());
  const full=await ld.locator('.source-passage p').allTextContents();assert.equal(full[0],long.example);assert.equal(full[1],long.exampleVi||'Nguồn chưa có bản dịch cho ví dụ này.');
  // A representative actual dictionary-recorded MP3 in the complete assembled site.
  const audio=data.rows.find(x=>x.audioUS&&fs.existsSync(path.join(site,x.audioUS)));assert.ok(audio,'No representative source MP3 in complete assembled site');
  await page.goto(url+'/v700/vocab-topics.html');await page.locator('#content').waitFor({state:'visible'});await page.locator('#search').fill(audio.term);
  const a=entry(audio.term);await a.waitFor();const req=page.waitForResponse(r=>r.url().includes('/'+audio.audioUS)&&r.ok(),{timeout:30000});await a.locator('[data-action="us"]').click();await req;
  await page.setViewportSize({width:1280,height:900});assert.ok(await noOverflow());
  assert.deepEqual(errors,[]);assert.ok(requests.every(x=>x.startsWith(url+'/')),'Unexpected non-local resource request');
  console.log('PASS actual hub and vocabulary links, 320/393/1280 layout, topic/EN-VI/letter/detail, existing SRS and basket non-overwrite/additive save, explicit SRS due review, source MP3 request and one-answer topic quiz');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exit(1)});

