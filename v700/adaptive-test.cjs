/* Real assembled site metadata + synthetic isolated learning profiles. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const A=require('./adaptive-study.js');
const site=path.resolve(process.argv[2]),idx=JSON.parse(fs.readFileSync(path.join(site,'v700/adaptive-index.json'),'utf8')),reg=A.registry(idx);
assert.equal(reg.exams.size,50);assert.equal(reg.currentQ.size,10000);
const ids=[...reg.exams.keys()];assert.equal(ids[0],'LR01');assert.equal(ids.at(-1),'LR50');
const groups=[...reg.currentGroups.values()],gram=groups.filter(g=>g.part===5&&g.topic==='Từ loại').slice(0,5);
assert.equal(gram.length,5);const p3=groups.filter(g=>g.part===3).slice(0,2),practice={groups:{}};
const now=1700000000000;
[...gram,...p3].forEach((g,i)=>practice.groups[g.id]={done:true,last:now+i,answers:Object.fromEntries(g.qs.map(q=>[q.id,g.part===5?(q.correct+1)%q.n:q.correct]))});
practice.groups[groups.find(g=>g.part===1).id]={done:true,correct:0,total:1}; // missing choices
const p= A.practiceEvidence(reg,practice),ps=A.summary(p.rows);
assert.equal(p.rows.length,11);assert.equal(ps.correct,6);assert.equal(ps.wrong,5);assert.equal(ps.omitted,0);assert.equal(ps.priority[0].part,5);assert.equal(ps.grammar[0].topic,'Từ loại');assert.equal(p.unscoredGroups,1);
const low=A.summary(p.rows.slice(-2));assert.equal(low.priority.length,0);
const cold=A.makePlan(A.summary([]),{target:800,minutes:30});assert.match(cold.note,/Chưa có/);assert.equal(cold.days.length,7);
for(const target of [800,900,990])for(const minutes of [30,45,60,90,120]){
 const plan=A.makePlan(ps,{target,minutes});
 assert.equal(plan.days.length,7);for(const day of plan.days){assert.equal(day.main+day.review+day.course,minutes);assert.ok(day.main>0&&day.review>0&&day.course>0)}
 assert.match(plan.days[0].url,/grammar-practice/);assert.equal(new URL(plan.days[0].url,'https://example.invalid/').searchParams.get('topic'),'Từ loại')
}
function makeAttempt(exam,revision,when,keep=5,interrupted=false){
 const gs=reg.exams.get(exam).versions.get(revision);assert.ok(gs);
 const qs=gs.flatMap(g=>g.qs);
 return {id:exam,bankRevision:revision,submitted:when,audioCompleted:true,interrupted,answers:Object.fromEntries(qs.slice(0,keep).map(q=>[q.id,q.correct]))};
}
const revExam=ids.find(id=>!['LR01','LR02','LR03','LR04','LR05'].includes(id)&&reg.exams.get(id).active==='r1');assert.ok(revExam,'Independent revised exam fixture');const rev=reg.exams.get(revExam).active;assert.equal(rev,'r1');
const base={
 [revExam]:makeAttempt(revExam,'base',now+1,200),LR01:makeAttempt('LR01','base',now+4,10,true),LR02:makeAttempt('LR02','base',now+3,10),
 LR03:makeAttempt('LR03','base',now+6,4),LR04:makeAttempt('LR04','base',now+2,6)
},revisions={[rev]:{[revExam]:makeAttempt(revExam,rev,now+7,25)}};
const sd=A.strictEvidence(reg,base,revisions),ss=A.summary(sd.rows);
assert.equal(sd.totalAttempts,4);assert.equal(sd.skipped,1);assert.equal(sd.chosen.length,3);assert.equal(sd.chosen[0].revision,rev);assert.equal(sd.rows.length,600);assert.equal(ss.correct,39);assert.equal(ss.omitted,561);assert.equal(ss.wrong,0);
assert.equal(sd.rows.filter(r=>r.q.g.exam===revExam).length,200);
const interruptedNewer={...revisions[rev][revExam],interrupted:true};
const oldOnly=A.strictEvidence(reg,{[revExam]:base[revExam]},{[rev]:{[revExam]:interruptedNewer}});
assert.equal(oldOnly.chosen[0].revision,'base');assert.equal(A.summary(oldOnly.rows).correct,200);
const q=gram[0].qs[0],line=p3[0].source[0];
const review={['question:'+q.id]:{kind:'question',id:q.id,wrong:true,marked:true,updated:now},bad:{kind:'question',id:'not-in-bank',wrong:true},['line:'+line]:{kind:'line',id:line,wrong:true,updated:now}};
const cues={[line+':sentence:1']:{sourceId:line,cue:1,wrong:false,marked:true,updated:now}};
const rr=A.reviewEvidence(reg,review,cues);assert.equal(rr.rows.length,3);assert.equal(rr.wrong,2);assert.equal(rr.marked,2);assert.equal(rr.cueRows,1);
const guidedAttempt={...makeAttempt('LR05','base',now+10,30),audioCompleted:false};
const gd=A.strictEvidence(reg,{LR05:guidedAttempt},{},'guided');assert.equal(gd.rows.length,200);assert.equal(A.summary(gd.rows).correct,30);assert.equal(A.strictEvidence(reg,{LR05:guidedAttempt},{}).rows.length,0);
const seed={
 [A.KEYS.guided]:{exams:{LR05:guidedAttempt},course:{1:true}},[A.KEYS.practice]:practice,[A.KEYS.strict]:base,[A.KEYS.revisions]:revisions,[A.KEYS.review]:review,[A.KEYS.cue]:cues,
 [A.KEYS.prefs]:{target:800,minutes:45,days:{'2026-12-31':{last:'proof'}},unrelated:'old'},
 'unrelated-key-for-review':{score:99}
};
// Exercise the actual shipped JS in a minimal DOM facade too. This does NOT
// assert visual layout; real Chromium below is an independent required gate.
async function vmSmoke(seedState){
 const vm=require('node:vm'),html=fs.readFileSync(path.join(site,'v700/adaptive-study.html'),'utf8'),script=fs.readFileSync(path.join(site,'v700/adaptive-study.js'),'utf8');
 const elements=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],{innerHTML:'',textContent:'',value:'',hidden:m[1]==='content',scrollIntoView(){}}]));
 const storage=new Map(Object.entries(seedState).map(([k,v])=>[k,JSON.stringify(v)]));
 vm.runInNewContext(script,{document:{getElementById:k=>elements[k]},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},URLSearchParams,location:{search:'',hash:''},addEventListener(){},fetch:async()=>({ok:true,json:async()=>idx}),console});
 await new Promise(r=>setImmediate(r));assert.equal(elements.content.hidden,false);assert.equal(elements.loading.hidden,true);return {elements,storage};
}
async function unitAndVm(){
 const {elements:e,storage}=await vmSmoke(seed);assert.match(e.priority.textContent,/Part 5.*0\/5/);assert.match(e.evidence.innerHTML,/11.*6\/11.*5/s);assert.equal(e.target.value,800);assert.match(e.planTitle.textContent,/800.*45/);
 assert.equal(e.planDays.innerHTML.match(/class="day"/g).length,7);assert.equal(e.errors.innerHTML.match(/class="topic"/g).length,5);
 assert.deepEqual(Object.fromEntries([...storage].map(([k,v])=>[k,JSON.parse(v)])),seed);
 e.minutes.onchange({target:{value:'90'}});const saved=JSON.parse(storage.get(A.KEYS.prefs));assert.equal(saved.minutes,90);assert.deepEqual(saved.days,seed[A.KEYS.prefs].days);
 e.source.onchange({target:{value:'strict'}});assert.match(e.evidence.innerHTML,/600.*39\/600.*561/s);assert.match(e.errors.innerHTML,/reviewRevision=r1/);
 e.more.onclick();assert.equal(e.errors.innerHTML.match(/class="topic"/g).length,24);
 e.source.onchange({target:{value:'guided'}});assert.match(e.evidence.innerHTML,/200.*30\/200.*170/s);assert.match(e.errors.innerHTML,/v120\/v700.html/);assert.match(e.sourceNote.textContent,/không coi là thi đủ quy trình/);
 e.source.onchange({target:{value:'practice'}});e.topicPart.onchange({target:{value:'5'}});assert.match(e.topics.innerHTML,/grammar-practice.html\?topic=/);assert.match(e.topics.innerHTML,/Từ loại/);
 const empty=await vmSmoke({});assert.match(empty.elements.priority.textContent,/Chưa có kết quả/);assert.match(empty.elements.planPriority.textContent,/Chưa có phần sai/);assert.equal(empty.storage.size,0);
 console.log('PASS pure unit + actual shipped render in Node VM: evidence, strict/guided revisions, topic links, no writes except explicit preferences, cold-start');
}
const types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{
 try{const url=new URL(req.url,'http://localhost'),name=path.resolve(site,'.'+decodeURIComponent(url.pathname));if(!name.startsWith(site+path.sep))throw Error('path');
 const b=fs.readFileSync(name);res.writeHead(200,{'Content-Type':types[path.extname(name)]||'application/octet-stream'});res.end(b)}catch{res.writeHead(404);res.end()}
});
(async()=>{
 await unitAndVm();if(process.argv.includes('--unit-only'))return;
 const {chromium}=require('playwright');
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const baseUrl='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({headless:true,...(process.env.EC_CHROMIUM_PATH?{executablePath:process.env.EC_CHROMIUM_PATH}:{}),args:process.env.EC_CHROMIUM_ARGS?JSON.parse(process.env.EC_CHROMIUM_ARGS):[]});
  const page=await browser.newPage({viewport:{width:320,height:720}}),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
  await page.addInitScript(s=>{if(!localStorage.getItem('adaptive-test-seeded')){for(const [k,v] of Object.entries(s))localStorage.setItem(k,JSON.stringify(v));localStorage.setItem('adaptive-test-seeded','1')}},seed);
  const saved=()=>page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,JSON.parse(localStorage.getItem(k))])),Object.keys(seed));
  const noOverflow=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow');
  await page.goto(baseUrl+'/v700/index.html#home');await page.locator('a[href="adaptive-study.html"]').waitFor({timeout:45000});
  assert.equal(await page.locator('#target').inputValue(),'800');await page.locator('a[href="adaptive-study.html"]').click();
  await page.locator('#content').waitFor({state:'visible',timeout:45000});
  assert.match(await page.locator('#priority').innerText(),/Part 5.*0\/5/);
  assert.match(await page.locator('#evidence').innerText(),/11.*6\/11.*5/s);
  assert.match(await page.locator('#topicPart').inputValue(),/all/);assert.match(await page.locator('#planTitle').innerText(),/800.*45/);
  assert.equal(await page.locator('.day').count(),7);
  assert.equal(await page.locator('#errors .topic').count(),5);
  assert.equal(await page.locator('#reviewList .topic').count(),3);await noOverflow();
  const before=await saved();assert.deepEqual(before,seed);
  await page.locator('#minutes').selectOption('90');const after=await saved();assert.equal(after[A.KEYS.prefs].minutes,90);assert.deepEqual(after[A.KEYS.prefs].days,seed[A.KEYS.prefs].days);assert.equal(after[A.KEYS.prefs].unrelated,'old');for(const k of Object.keys(seed).filter(k=>k!==A.KEYS.prefs))assert.deepEqual(after[k],seed[k]);
  await page.locator('#source').selectOption('strict');assert.match(await page.locator('#evidence').innerText(),/600.*39\/600.*561/s);assert.match(await page.locator('#availability').innerText(),/1 lượt nháp/);assert.equal(await page.locator('#errors .topic').count(),12);
  await page.locator('#more').click();assert.equal(await page.locator('#errors .topic').count(),24);
  const strictHref=await page.locator('#errors a[href*="reviewRevision"]').first().getAttribute('href');assert.ok(strictHref.includes('reviewRevision=r1'));await noOverflow();
  await page.locator('#source').selectOption('guided');assert.match(await page.locator('#evidence').innerText(),/200.*30\/200.*170/s);assert.match(await page.locator('#sourceNote').innerText(),/không coi là thi đủ quy trình/);
  await page.locator('#source').selectOption('practice');await page.locator('#topicPart').selectOption('5');
  const gramLink=page.locator('#topics a[href*="topic="]').first();assert.match((await gramLink.getAttribute('href')),/grammar-practice\.html/);
  await page.setViewportSize({width:393,height:852});await noOverflow();
  if(process.env.EC_ADAPTIVE_SCREENSHOT)await page.screenshot({path:process.env.EC_ADAPTIVE_SCREENSHOT,fullPage:true});
  await gramLink.click();await page.waitForFunction(()=>document.getElementById('stat-total')?.textContent==='1500',null,{timeout:45000});assert.equal(await page.locator('#topic').inputValue(),'Từ loại');assert.match(await page.locator('#selected-count').innerText(),/câu phù hợp/);
  await page.goto(baseUrl+'/v700/index.html#exam');await page.locator('a[href="adaptive-study.html?source=strict"]').waitFor({timeout:45000});await page.locator('a[href="adaptive-study.html?source=strict"]').click();await page.locator('#content').waitFor({state:'visible',timeout:45000});assert.equal(await page.locator('#source').inputValue(),'strict');
  await page.setViewportSize({width:1280,height:900});await noOverflow();
  await page.goto(baseUrl+'/v700/index.html#course');await page.locator('a[href="adaptive-study.html#plan"]').waitFor({timeout:45000});await page.locator('a[href="adaptive-study.html#plan"]').click();await page.locator('#content').waitFor({state:'visible'});assert.equal(new URL(page.url()).hash,'#plan');
  assert.deepEqual(errors,[]);assert.ok(requests.every(u=>u.startsWith(baseUrl+'/')),'unexpected non-local request');
  console.log('PASS actual V700 dashboard target 800, user entry links, active evidence/strict revisions, error lists, grammar filter and 320/393/1280 layout; explicit prefs preserve all other storage');
  const empty=await browser.newPage({viewport:{width:320,height:720}});await empty.goto(baseUrl+'/v700/adaptive-study.html');await empty.locator('#content').waitFor({state:'visible',timeout:45000});
  assert.match(await empty.locator('#priority').innerText(),/Chưa có kết quả/);assert.match(await empty.locator('#planPriority').innerText(),/Chưa có phần sai/);assert.equal(await empty.locator('.day').count(),7);assert.equal(await empty.evaluate(()=>localStorage.length),0);
  assert.ok(await empty.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  console.log('PASS cold-start profile gets balanced plan without fake score or writes');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exit(1)});

