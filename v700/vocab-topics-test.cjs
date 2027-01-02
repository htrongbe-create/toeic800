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
 const stub=init=>({innerHTML:'',textContent:'',value:'',hidden:false,children:[],dataset:{},scrollIntoView(){},focus(){},getBoundingClientRect(){return {top:10,bottom:210}},append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},querySelectorAll(sel){return sel==='[data-vocab-mode]'?this.children.filter(x=>x.dataset?.vocabMode):[]},setAttribute(k,v){this[k]=v},dispatchEvent(e){if(e.type==='change')this.onchange?.(e)},...init});
 const elements=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],stub({hidden:m[1]==='content'})]));
 const modeHTML=html.match(/<select id="mode">([\s\S]*?)<\/select>/)?.[1]||'';
 elements.mode.options=[...modeHTML.matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g)].map(m=>({value:m[1],textContent:m[2]}));
 for(const [k,v] of Object.entries({scope:'all',order:'az',letter:'all',detailFilter:'all',quantity:'20',direction:'en',mode:'flash'}))elements[k].value=v;
 const storage=new Map(Object.entries(seed).map(([k,v])=>[k,JSON.stringify(v)]));
 const u={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
 const listeners={},docListeners={},dynamic={};let markup='';
 Object.defineProperty(elements.practice,'innerHTML',{get:()=>markup,set:v=>{markup=v;for(const k of Object.keys(dynamic))delete dynamic[k];for(const m of v.matchAll(/\bid="([^"]+)"/g))dynamic[m[1]]=stub({disabled:false})}});
 const timers=new Map();let timerId=0,audios=[],utterances=[],voices=[],deviceCalls=0;
 class FakeAudio{constructor(url){this.url=url;audios.push(this)}play(){return Promise.resolve()}pause(){this.paused=true}}
 class FakeUtterance{constructor(text){this.text=text;utterances.push(this)}}
 const math=Object.create(Math);math.random=()=>.417;
 const context={document:{getElementById:k=>elements[k]||dynamic[k]||null,querySelector:()=>null,createElement:()=>stub({}),head:stub({}),documentElement:{dataset:{}},addEventListener:(k,v)=>docListeners[k]=v},innerHeight:740,Event,localStorage:u,URL,URLSearchParams,Math:math,location:{search:'',hash:'',origin:'http://localhost',href:'http://localhost/v700/vocab-topics.html',reload(){throw Error('Unexpected reload')}},addEventListener:(k,v)=>listeners[k]=v,fetch:async()=>({ok:true,json:async()=>data}),console,setTimeout:(f)=>{timers.set(++timerId,f);return timerId},clearTimeout:id=>timers.delete(id),Audio:FakeAudio,SpeechSynthesisUtterance:FakeUtterance,speechSynthesis:{getVoices:()=>voices,speak(){deviceCalls++},cancel(){}}};
 context.window=context;vm.createContext(context);
 vm.runInContext(fs.readFileSync(path.join(site,'compass-v27-core.js'),'utf8'),context);const helper=path.join(site,'v700/vocab-drills.js');if(fs.existsSync(helper))vm.runInContext(fs.readFileSync(helper,'utf8'),context);vm.runInContext(script,context);
 await new Promise(r=>setImmediate(r));assert.equal(elements.content.hidden,false);assert.equal(elements.loading.hidden,true);assert.match(elements.selection.textContent,/3[.]420/);
 assert.equal(elements.list.innerHTML.match(/class="word"/g).length,20);
 elements.family.value='finance';elements.family.onchange();assert.match(elements.selection.textContent,/Tài chính/);elements.search.value='hoa don';elements.search.oninput();assert.match(elements.list.innerHTML,/invoice/);
 assert.deepEqual(Object.fromEntries([...storage].map(([k,v])=>[k,JSON.parse(v)])),seed);
 const click=(action,key)=>docListeners.click({target:{closest:()=>({dataset:{action,key},disabled:false})}});
 const note=()=>elements.notice.hidden?'':elements.notice.textContent;
 // Separate recorded and device audio. A resolved play promise alone is not
 // a status claim; use actual onplaying. No voices is an honest limitation.
 click('us','invoice');await Promise.resolve();assert.equal(audios.length,1);assert.equal(note(),'');audios[0].onplaying();assert.match(note(),/Đang phát MP3 US/);
 click('us','abbreviation');assert.match(note(),/chưa có giọng tiếng Anh/);assert.equal(deviceCalls,0);assert.equal(audios.length,1);
 click('example','abbreviation');assert.match(note(),/chưa có giọng tiếng Anh/);assert.equal(deviceCalls,0);
 voices=[{lang:'en-GB',name:'Test British device'}];click('device-us','invoice');assert.equal(note(),'');assert.equal(deviceCalls,1);assert.equal(utterances.at(-1).lang,'en-GB');utterances.at(-1).onstart();assert.match(note(),/giọng thiết bị \(en-GB\).*Không phải MP3/);
 click('example','abbreviation');assert.equal(note(),'');utterances.at(-1).onerror();assert.match(note(),/không phát được giọng đọc/);
 click('us','invoice');assert.equal(note(),'');audios.at(-1).onerror();assert.match(note(),/MP3 trong kho không phát được/);assert.equal(deviceCalls,2); // no hidden fallback
 click('us','abbreviation');assert.equal(note(),'');const timeout=[...timers.values()].at(-1);timeout();assert.match(note(),/không phát được giọng đọc/);
 assert.deepEqual(Object.fromEntries([...storage].map(([k,v])=>[k,JSON.parse(v)])),seed);
 elements.search.value='';elements.scope.value='new';elements.search.oninput();elements.quantity.value='10';elements.start.onclick();assert.match(markup,/Thẻ 1\/10/);const first=markup.match(/<strong>(.*?)<\/strong>/)[1];dynamic.reveal.onclick();dynamic.wrong.onclick();assert.match(markup,/Thẻ 2\/10/);
 const second=markup.match(/<strong>(.*?)<\/strong>/)[1];elements.search.value='no-matching-vocabulary-xyz';elements.search.oninput();elements.family.value='travel';elements.family.onchange();assert.match(markup,/Thẻ 2\/10/);assert.ok(elements.start.disabled);assert.ok(!elements.roundStatus.hidden);
 const state=JSON.parse(u.getItem('ec-v27-state'));state.cards['another tab']={term:'another tab',vi:'giữ lại',due:123};state.plans.other={done:true};u.setItem('ec-v27-state',JSON.stringify(state));listeners.storage({key:'ec-v27-state'});assert.match(markup,/Thẻ 2\/10/);listeners.pageshow({persisted:true});assert.match(markup,/Thẻ 2\/10/);
 dynamic.reveal.onclick();const key=reg.rows.find(x=>x.term===second)?.key;assert.ok(key);
 const later=JSON.parse(u.getItem('ec-v27-state'));later.cards['newer still']={term:'newer still',vi:'giữ lại',due:456};u.setItem('ec-v27-state',JSON.stringify(later));click('save-srs',key);
 assert.deepEqual(JSON.parse(u.getItem('ec-v27-state')).cards['newer still'],later.cards['newer still']);assert.deepEqual(JSON.parse(u.getItem('ec-v27-state')).plans.other,{done:true});
 const basketNew={...oldBasket,'another tab':{term:'another tab',vi:'giữ lại'}};u.setItem('ec-v700-dict-words-v1',JSON.stringify(basketNew));click('save-basket',key);assert.deepEqual(JSON.parse(u.getItem('ec-v700-dict-words-v1'))['another tab'],basketNew['another tab']);assert.match(markup,/Thẻ 2\/10/);
 dynamic.right.onclick();for(let i=2;i<10;i++){dynamic.reveal.onclick();dynamic.right.onclick()}assert.match(markup,/9\/10 tự nhớ đúng/);elements.search.value='invoice';elements.search.oninput();assert.match(markup,/9\/10 tự nhớ đúng/);dynamic['retry-wrong'].onclick();assert.match(markup,/Thẻ 1\/1/);assert.equal(markup.match(/<strong>(.*?)<\/strong>/)[1],first);dynamic['cancel-round'].onclick();assert.match(markup,/Chọn bộ lọc/);assert.equal(elements.listSection.hidden,false);
 console.log('PASS exact data and filters, real core VM: round pinned, 2/10 and retry retained, cross-tab latest-state writes preserve unrelated entries, explicit exit; recorded/device separate and actual start/error/timeout/no-voice statuses honest');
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
  // Explicit context is required for the same-origin second tab that exercises shared storage.
  const context=await browser.newContext({viewport:{width:320,height:720}});
  const page=await context.newPage(),errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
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
  // Mobile active round survives changes and another tab's actual writes.
  await page.goto(url+'/v700/vocab-topics.html?family=finance&scope=new');await page.locator('#content').waitFor({state:'visible'});await page.locator('#quantity').selectOption('10');await page.locator('#start').click();
  const firstTerm=await page.locator('#practice .cardface strong').innerText();await page.locator('#reveal').click();await page.locator('#wrong').click();const secondTerm=await page.locator('#practice .cardface strong').innerText();
  await page.locator('#search').fill('no-matching-vocabulary-xyz');await page.locator('#family').selectOption('all');assert.match(await page.locator('#practice .score').innerText(),/Thẻ 2\/10/);assert.ok(await page.locator('#start').isDisabled());assert.ok(await page.locator('#roundStatus').isVisible());
  const peer=await context.newPage();await peer.goto(url+'/v700/vocab-topics.html');await peer.locator('#content').waitFor({state:'visible'});
  await peer.evaluate(()=>{const k='ec-v27-state',s=JSON.parse(localStorage.getItem(k));s.cards['other tab']={term:'other tab',vi:'giữ lại',due:123};s.plans.crossTab={done:true};localStorage.setItem(k,JSON.stringify(s));const b='ec-v700-dict-words-v1',o=JSON.parse(localStorage.getItem(b));o['other tab']={term:'other tab',vi:'giữ lại'};localStorage.setItem(b,JSON.stringify(o))});
  await page.waitForFunction(()=>EC27.S.cards['other tab']?.vi==='giữ lại');assert.match(await page.locator('#practice .score').innerText(),/Thẻ 2\/10/);assert.equal(await page.locator('#practice .cardface strong').innerText(),secondTerm);
  await page.locator('#reveal').click();await peer.evaluate(()=>{const k='ec-v27-state',s=JSON.parse(localStorage.getItem(k));s.cards['newer peer']={term:'newer peer',vi:'giữ lại',due:456};localStorage.setItem(k,JSON.stringify(s))});
  await page.locator('#practice [data-action="save-srs"]').click();await page.locator('#practice [data-action="save-basket"]').click();
  const cross=await saved();assert.equal(cross['ec-v27-state'].cards['newer peer'].vi,'giữ lại');assert.deepEqual(cross['ec-v27-state'].plans.crossTab,{done:true});assert.equal(cross['ec-v700-dict-words-v1']['other tab'].vi,'giữ lại');assert.equal(cross['ec-v27-state'].cards[T.norm(secondTerm)].vi,reg.rows.find(x=>x.term===secondTerm).vi);
  await page.locator('#right').click();for(let i=2;i<10;i++){await page.locator('#reveal').click();await page.locator('#right').click()}
  assert.match(await page.locator('#practice').innerText(),/9\/10 tự nhớ đúng/);await page.locator('#scope').selectOption('all');await page.locator('#search').fill('invoice');assert.match(await page.locator('#practice').innerText(),/9\/10 tự nhớ đúng/);await page.locator('#retry-wrong').click();assert.match(await page.locator('#practice .score').innerText(),/Thẻ 1\/1/);assert.equal(await page.locator('#practice .cardface strong').innerText(),firstTerm);await page.locator('#cancel-round').click();assert.ok(await page.locator('#listSection').isVisible());assert.ok(await page.locator('#start').isEnabled());assert.ok(await noOverflow());await peer.close();
  // Quiz choice remains pinned if filters change after an incorrect answer.
  await page.locator('#search').fill('');await page.locator('#family').selectOption('finance');await page.locator('#mode').selectOption('quiz');await page.locator('#start').click();
  const qTerm=await page.locator('#practice .cardface strong').innerText(),qExpected=reg.byKey.get(qTerm).vi,qChoices=page.locator('#practice .quiz-options button'),qLabels=await qChoices.allTextContents();await qChoices.nth(qLabels.findIndex(x=>x.replace(/^[A-D]\.\s*/,'').trim()!==qExpected)).click();
  await page.locator('#search').fill('unmatched-xyz');assert.equal(await page.locator('#practice .cardface strong').innerText(),qTerm);assert.match(await page.locator('#practice .quiz-feedback').innerText(),/Chưa đúng/);await page.locator('#quiz-next').click();assert.match(await page.locator('#practice .score').innerText(),/Câu 2\/10/);await page.locator('#cancel-round').click();
  // Real no-device-voice branch, deliberately stubbed so this tests messaging,
  // not claims that Chromium's or the user's installed speech voices work.
  await page.goto(url+'/v700/vocab-topics.html');await page.locator('#content').waitFor({state:'visible'});await page.locator('#search').fill('abbreviation');
  await page.evaluate(()=>Object.defineProperty(speechSynthesis,'getVoices',{configurable:true,value:()=>[]}));
  const ab=entry('abbreviation');await ab.waitFor();assert.match(await ab.locator('[data-action="us"]').innerText(),/Thử giọng thiết bị US/);await ab.locator('[data-action="us"]').click();assert.match(await page.locator('#notice').innerText(),/chưa có giọng tiếng Anh/);
  await ab.locator('summary').first().click();await ab.locator('[data-action="example"]').click();assert.match(await page.locator('#notice').innerText(),/chưa có giọng tiếng Anh/);assert.ok(await noOverflow());
  // Long source passages must remain collapsed by default and preserve both sides.
  const long=data.rows.find(x=>(x.example.length>500||x.exampleVi.length>500)&&T.filter(reg,{search:x.term}).findIndex(y=>y.key===x.key)<20);assert.ok(long);
  await page.goto(url+'/v700/vocab-topics.html');await page.locator('#content').waitFor({state:'visible'});await page.locator('#search').fill(long.term);const lr=entry(long.term);await lr.waitFor();await lr.locator('summary').first().click();
  const ld=lr.locator('details.long-example');assert.ok(await ld.isVisible());assert.equal(await ld.getAttribute('open'),null);assert.ok(await ld.locator('.source-passage').isHidden());await ld.locator('summary').click();assert.ok(await ld.locator('.source-passage').isVisible());
  const full=await ld.locator('.source-passage p').allTextContents();assert.equal(full[0],long.example);assert.equal(full[1],long.exampleVi||'Nguồn chưa có bản dịch cho ví dụ này.');
  // A representative actual dictionary-recorded MP3 in the complete assembled site.
  const audio=data.rows.find(x=>x.audioUS&&fs.existsSync(path.join(site,x.audioUS)));assert.ok(audio,'No representative source MP3 in complete assembled site');
  await page.goto(url+'/v700/vocab-topics.html');await page.locator('#content').waitFor({state:'visible'});await page.locator('#search').fill(audio.term);
  const a=entry(audio.term);await a.waitFor();assert.match(await a.locator('[data-action="us"]').innerText(),/MP3 US/);assert.match(await a.locator('[data-action="device-us"]').innerText(),/Thử giọng thiết bị US/);const req=page.waitForResponse(r=>r.url().includes('/'+audio.audioUS)&&r.ok(),{timeout:30000});await a.locator('[data-action="us"]').click();await req;await page.waitForFunction(()=>document.querySelector('#notice')?.textContent.includes('Đang phát MP3 US'),{},{timeout:12000});
  await page.setViewportSize({width:1280,height:900});assert.ok(await noOverflow());
  assert.deepEqual(errors,[]);assert.ok(requests.every(x=>x.startsWith(url+'/')),'Unexpected non-local resource request');
  console.log('PASS actual hub and vocabulary links, 320/393/1280 layout, topic/EN-VI/letter/detail, existing SRS and basket non-overwrite/additive save, explicit SRS due review, source MP3 request and one-answer topic quiz');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exit(1)});

