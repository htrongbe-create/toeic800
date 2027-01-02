const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),A=require('./adaptive-study.js');
const root=path.resolve(process.argv[2]),types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.mp3':'audio/mpeg'};
const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}catch{res.writeHead(404);res.end()}});
const slot=g=>g.exam+'|'+g.part+'|'+g.group;
const saved=g=>({done:true,last:Date.now(),answers:Object.fromEntries(g.qs.map(q=>[q.id,(q.correct+1)%q.n]))});
function makeScenario(reg,part){
 let available=[...reg.currentGroups.values()].filter(g=>g.part===part).sort((a,b)=>a.exam.localeCompare(b.exam)||a.group-b.group);
 let topic=null;if(part===5){topic=available.find(g=>g.topic&&g.topic!=='Hỗn hợp').topic;available=available.filter(g=>g.topic===topic)}
 let candidates=[],count=0;for(const g of available){candidates.push(g);count+=g.qs.length;if(count>=5)break}
 assert.ok(count>=5&&available.length>candidates.length);
 const practice={groups:Object.fromEntries(candidates.map(g=>[g.id,saved(g)]))};
 const stats=A.summary(A.practiceEvidence(reg,practice).rows);
 assert.equal(stats.priority[0].part,part);if(part===5)assert.equal(stats.grammar[0].topic,topic);
 const data={practice},fresh=A.freshGroup(reg,data,part,topic);
 assert.ok(fresh&&!candidates.some(g=>slot(g)===slot(fresh)));assert.equal(fresh.part,part);if(topic)assert.equal(fresh.topic,topic);
 const plan=A.makePlan(stats,{target:800,minutes:60},reg,data),u=new URL(plan.days[6].url,'http://localhost/v700/adaptive-study.html');
 assert.equal(u.searchParams.get('exam'),fresh.exam);assert.equal(+u.searchParams.get('group'),fresh.group);assert.notEqual(plan.days[6].url,plan.days[0].url);
 const exhausted={practice:{groups:Object.fromEntries(available.map(g=>[g.id,{done:true}]))}};
 assert.equal(A.freshGroup(reg,exhausted,part,topic),null);
 assert.match(A.makePlan(stats,{target:800,minutes:60},reg,exhausted).days[6].title,/Ôn lại/);
 return {part,practice,fresh,plan,topic};
}
(async()=>{
 const idx=JSON.parse(await fs.readFile(path.join(root,'v700/adaptive-index.json'),'utf8')),reg=A.registry(idx);
 const samples=[2,5,7].map(p=>makeScenario(reg,p));
 const ex=[...reg.exams.entries()].find(([exam,v])=>v.active!=='base'&&v.versions.get('base').some((g,i)=>v.versions.get(v.active)[i].id!==g.id));
 const [exam,rev]=ex,old=rev.versions.get('base').find((g,i)=>rev.versions.get(rev.active)[i].id!==g.id),cur=rev.versions.get(rev.active).find(g=>slot(g)===slot(old));assert.notEqual(old.id,cur.id);
 const archivedState={practice:{groups:{[old.id]:{done:true,answers:{[old.qs[0].id]:0}}}}};
 assert.ok(A.seenGroups(reg,archivedState).has(slot(cur)));
 const strict={strict:{[exam]:{id:exam,submitted:Date.now(),answers:{}}}};assert.ok(A.seenGroups(reg,strict).has(slot(cur)));
 const guidance={guided:{exams:{[exam]:{id:exam,answers:{[old.qs[0].id]:0}}}}};assert.ok(A.seenGroups(reg,guidance).has(slot(cur)));
 const qids=[...reg.currentGroups.values()].filter(g=>g.part===2).slice(0,220);
 const beyond={practice:{groups:Object.fromEntries(qids.map(g=>[g.id,saved(g)]))}};
 assert.equal(A.practiceEvidence(reg,beyond.practice).rows.length,200);assert.equal(A.seenGroups(reg,beyond).size,220);
 console.log('PASS fresh same-Part/topic group excludes all history, archived IDs, full strict/guided and >200 evidence; honest exhausted fallback');
 if(process.argv.includes('--static'))return;
 const {chromium}=require('playwright');await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 let browser;try{
  browser=await chromium.launch({headless:true});
  for(const test of samples){
   const context=await browser.newContext({viewport:{width:390,height:844}});const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   const seed=JSON.stringify(test.practice);
   await context.addInitScript(({key,seed})=>{if(localStorage.getItem(key)===null)localStorage.setItem(key,seed)},{key:A.KEYS.practice,seed});
   await page.goto(base+'/v700/adaptive-study.html');const day=page.locator('#planDays .day').nth(6);await day.waitFor({timeout:45000});
   assert.match(await day.innerText(),/nhóm chưa có đáp án lưu/i);
   const href=await day.locator('a.primary').getAttribute('href'),u=new URL(href,base+'/v700/adaptive-study.html');
   assert.equal(u.searchParams.get('exam'),test.fresh.exam);assert.equal(+u.searchParams.get('part'),test.part);assert.equal(+u.searchParams.get('group'),test.fresh.group);
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),A.KEYS.practice),seed);
   await day.locator('a.primary').click();await page.getByRole('heading',{name:test.fresh.exam+' · Part '+test.part}).waitFor({timeout:45000});
   assert.match(await page.locator('main').innerText(),new RegExp('Nhóm '+test.fresh.group+'/'));
   assert.deepEqual(errors,[]);await context.close();
  }
  console.log('PASS actual Day 7 links Part 2, 5, 7 open precise unattempted groups, same grammar where available, no progress write by planner');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()});
