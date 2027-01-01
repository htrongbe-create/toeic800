/* Synthetic-data-only tests. node v700/test_backup.cjs SITE or --unit. */
const assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),http=require('node:http');
const here=__dirname;
require('./backup-core.js');
const B=globalThis.EC700Backup;
const legacy='english-compass-v120-state-v1',srs='ec-v27-state',notes='ec-v700-dict-notes-v1',courseSteps='ec-v700-course-steps-1',dash='ec-v700-dashboard-1',words='ec-v700-dict-words-v1',reviews='ec-v700-review-v1',strict='ec-v600-strict-1',revs='ec-v600-strict-revisions-1',cues='ec-v700-sentence-progress-v1',drill='ec-v201-exam-drill-v1',miniL='ec-v700-mini-listening-v1',miniR='ec-v700-mini-reading-01-v1';
const oldKeys=['ec-v600-strict-1','ec-v550-diagnosis-1','ec-v500-dict-1','ec-v450-focus-1','ec-v400-lab-1','ec-v300-review-1','ec-v240-study-1','ec-v201-exam-drill-v1','english-compass-v100-practice-v1','english-compass-v120-state-v1','english-compass-800-v2','ec-v200-error-review-1','ec-v200-daily-plan-1','ec-v200-attempt-history-1','ec-v27-state','ec-v180-notebook-1','ec-v45-state','ec-v34-state','ec-v25-listening','ec-v25-toeic-speaking','ec-v28-video-store','ec-v22-word-inbox','ec-v241-recent','ec-v201-theme','ec-v260-tools-1'];
const card=(term,vi,due)=>({term,vi,source:'QA',due,interval:1,stage:0,ease:2.5,lapses:0,reps:1});
const event=(kind,time)=>({kind,time,date:'2026-12-31'});
const SOURCE={
 [strict]:{LR01:{id:'LR01',submitted:11,audioCompleted:true,result:{correct:112}}},
 [revs]:{r1:{LR02:{id:'LR02',bankRevision:'r1',submitted:21},LR03:{id:'LR03',bankRevision:'r1',submitted:22}}},
 [drill]:{groups:{g1:{done:true,total:3,correct:2},g2:{done:true,total:1,correct:1}},lines:{line1:{done:true}}},
 [cues]:{'cue-old':{sourceId:'source-1',exam:'LR01',part:3,group:1,line:1,cue:1,attempts:2,updated:101},'cue-phone':{sourceId:'source-2',exam:'LR02',part:4,group:1,line:1,cue:1,perfect:true,updated:102}},
 [notes]:{shared:'Ghi chú từ điện thoại',onlyphone:'Lỗi âm nối đã lưu'},
 [miniL]:{l05:{attempts:2,first:true,last:false}},[miniR]:{answers:{'V700-MR-01':0},index:0},
 'ec-v240-study-1':{answers:{a1:{id:'a1',part:5,ok:true}},dictation:{d1:{perfect:true}},tasks:{t:{skill:'writing'}},drafts:{w:'draft'},history:[{skill:'reading',id:'x',t:100,date:'2026-12-31',score:100}]},
 'english-compass-v100-practice-v1':{records:{r1:{count:1}},last:'r1'},
 [words]:{'backup word':{term:'backup word',vi:'từ kiểm thử',pos:'n.',exam:'LR01',part:3,lineId:'line1'}},
 [reviews]:{'question:q1':{kind:'question',id:'q1',exam:'LR01',part:5,wrong:true,marked:true,updated:111}},
 [srs]:{version:27,settings:{name:'QA',minutes:60,target:'toeic',accent:'en-US',rate:.9},cards:{shared:card('shared','nghĩa nguồn',101),phone:card('phone','điện thoại',102)},events:[event('review',1),event('review',2)],plans:{},tech:{},favorites:[],imported:{},gameMistakes:[]},
 'ec-v22-word-inbox':[{term:'shared',meaning:'nguồn'},{term:'phone',meaning:'điện thoại'}],
 'ec-v180-notebook-1':[{id:'n1',en:'shared',vi:'nguồn',stage:0},{id:'n2',en:'phone',vi:'điện thoại',stage:0}],
 'ec-v500-dict-1':{r1:{due:100}},'ec-v300-review-1':{items:{r1:{next:100}}},'ec-v200-error-review-1':{r1:{due:100}},
 'ec-v450-focus-1':{items:{f:{attempts:1,first:true}},history:[{id:'f',time:1}]},
 'ec-v400-lab-1':{micro:{m:{ok:true}},translation:{t:{done:true}},speed:[{time:1}]},
 [courseSteps]:{'1':{theory:true,listening:true},'2':{writing:true}},
 [dash]:{target:800,minutes:60,days:{'2026-12-31':{part:true,vocab:true}}},
 [legacy]:{course:{1:true,2:true},studio:{},vocab:{},exams:{}},
 'ec-v550-diagnosis-1':{weeks:{w1:{done:true}},feedback:[{time:1}]},'ec-v200-daily-plan-1':{1:{tasks:[]}},'ec-v200-attempt-history-1':[{id:'test1',submitted:10,correct:100},{id:'test2',submitted:11,correct:120}],
 'ec-v260-tools-1':{plan:{minutes:60,focus:'balanced'},daily:{'2026-12-31':{srs:true}},pronunciation:{p1:true}},
 'ec-v28-video-store':{lessons:{clip1:{notes:'QA note'}},fav:['clip1'],recent:['clip1'],scores:{},custom:[]},
 'ec-v25-listening':{items:{l:{done:true}},quiz:{},saved:[]},'ec-v25-toeic-speaking':{s1:{done:true}},'english-compass-speaking-v23':{items:{s:{status:'done'}},days:{'2026-12-31':1},bookmarks:['s'],last:null,goal:10},
 'compass-writing-v24':{v:1,answers:{w1:'Answer'},drafts:{w2:'Draft'},checks:{},ratings:{},history:[],exam:null,last:null},'compass-v26-dict':{s1:{right:2,total:3}},'compass-v26-native':{s1:{done:true}},
 'ec-v220-voice-lab':{l1:{perfect:true}},'ec-v87-dictation-v1':{l1:{correct:true}},'c26-media-fav':{v1:true},'c26-media-notes':{v1:'QA study note'},
 'ec-v86:toeic':{history:{t:{status:'done'}},drafts:{}},'ec-v86:communication':{history:{t:{status:'done'}},drafts:{}},'ec-v86:technical':{history:{t:{status:'done'}},drafts:{}},
 'ec-v45-state':{goal:990,history:[{id:'h1',ok:true}],done:{x:true},drafts:{},vocabSeen:[],reviewQueue:{},notes:[]},'ec-v34-state':{done:{s1:true},last:null,bookmarks:['s1']},'ec-v84-state':{history:[{id:'h1',ok:true}],done:{s1:true},drafts:{},best:{},self:{}},
 'english-compass-800-v2':{duration:90,attempts:[{id:'old1',ok:true}],vocab:{v1:{due:100}},vlogs:[],activities:[],tests:[],course:{1:{lesson:true}},longPhraseProgress:{},studySeconds:{'2026-12-31':100}},
 'ec-v241-recent':{id:'home',time:100},'ec-v201-theme':'light','ec-v220-device-fallback':true
};
const DEST={
 [notes]:{shared:'Ghi chú máy tính cần giữ',onlypc:'Ghi chú máy tính'},
 [srs]:{...SOURCE[srs],settings:{...SOURCE[srs].settings,minutes:45},cards:{shared:card('shared','nghĩa máy tính',999),pc:card('pc','máy tính',998)},events:[event('review',1),event('review',3)]},
 [words]:{'pc word':{term:'pc word',vi:'từ máy tính'}},
 [drill]:{groups:{g1:{done:true,total:3,correct:3},g3:{done:true,total:2,correct:2}},lines:{line3:{done:true}}},
 [revs]:{r1:{LR02:{id:'LR02',bankRevision:'r1',submitted:999}},r2:{LR02:{id:'LR02',bankRevision:'r2',submitted:45}}},
 [courseSteps]:{'1':{theory:false,reading:true},'3':{vocab:true}},
 [dash]:{target:900,minutes:45,days:{'2026-12-31':{part:false,dict:true}}},
 [legacy]:{course:{1:false,3:true},studio:{},vocab:{},exams:{}},
 [miniR]:{answers:{'V700-MR-02':1},index:1},
 'ec-v22-word-inbox':[{term:'SHARED',meaning:'máy tính'},{term:'pc',meaning:'máy tính'}],
 'ec-v180-notebook-1':[{id:'pc1',en:'SHARED',vi:'máy tính',stage:4}],
 'ec-v200-attempt-history-1':[{id:'test1',submitted:10,correct:199}],
 'ec-v201-theme':'dark'
};
const unknown={'private-sync-token':'QA-fake-token','english-compass-ets-private-v11':'{"private":"QA"}','c26-media-own':'[{"source":"QA-private"}]'};
const raw=x=>Object.fromEntries(Object.entries(x).map(([k,v])=>[k,JSON.stringify(v)]));
const cleanRaw=JSON.parse(JSON.stringify(raw(SOURCE)));
class Mem{
 constructor(x={}){this.data=new Map(Object.entries(x));this.writes=0;this.failKey=null}
 getItem(k){return this.data.get(k)??null}
 setItem(k,v){if(this.failKey===k){this.failKey=null;throw Error('quota')}this.writes++;this.data.set(k,String(v))}
 removeItem(k){this.data.delete(k)}
 dump(){return Object.fromEntries(this.data.entries())}
}
const modes=(rows)=>Object.fromEntries(rows.map(r=>[r.key,r.defaultMode]));
const payload=(source)=>({format:B.FORMAT,date:'2026-12-31T00:00:00.000Z',entries:raw(source)});
const get=(s,k)=>JSON.parse(s.getItem(k));
const by=(rows,k)=>rows.find(r=>r.key===k);
function assertMerged(v){
 assert.deepEqual(v[notes],{...DEST[notes],onlyphone:SOURCE[notes].onlyphone});
 assert.deepEqual(v[srs].cards,{...DEST[srs].cards,phone:SOURCE[srs].cards.phone});
 assert.equal(v[srs].settings.minutes,45);assert.equal(v[srs].events.length,3);assert.deepEqual(v[srs].events.map(e=>e.time),[1,2,3]);
 assert.deepEqual(v[words],{...DEST[words],...SOURCE[words]});
 assert.deepEqual(v[drill].groups,{...DEST[drill].groups,g2:SOURCE[drill].groups.g2});
 assert.deepEqual(v[revs].r1,{...DEST[revs].r1,LR03:SOURCE[revs].r1.LR03});
 assert.deepEqual(v[revs].r2,DEST[revs].r2);
 assert.deepEqual(v[courseSteps]['1'],{theory:false,reading:true,listening:true});
 assert.deepEqual(v[courseSteps]['2'],SOURCE[courseSteps]['2']);
 assert.deepEqual(v[courseSteps]['3'],DEST[courseSteps]['3']);
 assert.deepEqual(v[dash],{target:900,minutes:45,days:{'2026-12-31':{part:false,dict:true,vocab:true}}});
 assert.deepEqual(v[legacy].course,{1:false,2:true,3:true});
 assert.deepEqual(v[miniR],{answers:{'V700-MR-02':1,'V700-MR-01':0},index:1});
 assert.equal(v['ec-v22-word-inbox'].length,3);assert.equal(v['ec-v22-word-inbox'][0].meaning,'máy tính');
 assert.equal(v['ec-v180-notebook-1'].length,2);assert.equal(v['ec-v180-notebook-1'][0].stage,4);
 assert.equal(v['ec-v200-attempt-history-1'].length,2);assert.equal(v['ec-v200-attempt-history-1'][0].correct,199);
 assert.equal(v['ec-v201-theme'],'dark');
}
function units(){
 assert.equal(B.keys.length,new Set(B.keys).size);assert.deepEqual([...B.keys].sort(),Object.keys(SOURCE).sort());
 assert.ok(oldKeys.every(k=>B.keys.includes(k)));
 for(const k of [notes,words,cues,courseSteps,dash,reviews,revs,miniL,miniR])assert.ok(B.keys.includes(k));
 const src=new Mem({...cleanRaw,...unknown});const b=B.exportBackup(src);assert.deepEqual({...b.entries},cleanRaw);assert.equal(src.writes,0);assert.deepEqual({...B.exportBackup(src,[notes]).entries},{[notes]:cleanRaw[notes]});
 const clean=new Mem(unknown),rows=B.preview(clean,b);assert.equal(clean.writes,0);assert.ok(rows.every(r=>r.status==='new'));
 assert.equal(B.apply(clean,B.plan(rows,modes(rows))),B.keys.length);assert.deepEqual(clean.dump(),{...unknown,...cleanRaw});
 const dest=new Mem({...raw(DEST),...unknown}),mergedRows=B.preview(dest,b);const before=dest.dump();assert.deepEqual(dest.dump(),before);assert.equal(by(mergedRows,notes).conflicts,1);
 const change=B.plan(mergedRows,modes(mergedRows));assert.ok(change.every(c=>!c.destructive));B.apply(dest,change);
 assertMerged(Object.fromEntries(B.keys.map(k=>[k,get(dest,k)])));assert.equal(dest.getItem('private-sync-token'),unknown['private-sync-token']);
 const again=B.preview(dest,b);assert.equal(B.plan(again,modes(again)).length,0);
 const eventsA={...SOURCE[srs],events:[{kind:'review',id:'shared',time:1,date:'2026-12-31'}]},eventsB={...eventsA,events:[{kind:'save',id:'shared',time:1,date:'2026-12-31'}]};
 const eventStore=new Mem(raw({[srs]:eventsA})),evtRows=B.preview(eventStore,payload({[srs]:eventsB}));B.apply(eventStore,B.plan(evtRows,modes(evtRows)));assert.equal(get(eventStore,srs).events.length,2);
 const noteStore=new Mem(raw({'ec-v180-notebook-1':[{id:'same',en:'existing',vi:'existing'}]})),ns=B.preview(noteStore,payload({'ec-v180-notebook-1':[{id:'same',en:'new wording',vi:'incoming'}]}));assert.equal(B.plan(ns,modes(ns)).length,0);
 
 const replaceRows=B.preview(dest,payload({[notes]:{new:'replacement'}}));assert.equal(B.plan(replaceRows,{[notes]:'keep'}).length,0);
 const cp=B.plan(replaceRows,{[notes]:'replace'});assert.equal(cp[0].destructive,true);assert.throws(()=>B.apply(dest,cp),/Chưa xác nhận/);B.apply(dest,cp,{allowReplace:true});assert.deepEqual(get(dest,notes),{new:'replacement'});
 const old={format:B.FORMAT,date:'2026-12-30',entries:raw({[legacy]:SOURCE[legacy],'ec-v201-theme':'dark',[srs]:SOURCE[srs]})};
 const oldDest=new Mem;B.apply(oldDest,B.plan(B.preview(oldDest,old),modes(B.preview(oldDest,old))));assert.deepEqual(oldDest.dump(),old.entries);
 assert.throws(()=>B.validateBackup({...old,entries:{...old.entries,'syncToken':'"QA"'}}),/không được phép/);
 assert.throws(()=>B.validateBackup(payload({[legacy]:{course:{}}})),/Thiếu trường/);
 assert.throws(()=>B.validateBackup(payload({[notes]:['bad']})),/Sai cấu trúc/);
 assert.throws(()=>B.validateBackup({...old,entries:{[notes]:'{"__proto__":{"polluted":true}}'}}),/không an toàn/);
 assert.equal(({}).polluted,undefined);
 const deep='{"x":'.repeat(52)+'1'+'}'.repeat(52);assert.throws(()=>B.validateBackup({...old,entries:{[reviews]:deep}}),/quá phức tạp/);
 assert.throws(()=>B.validateBackup({...old,entries:{[notes]:'x'.repeat(10_000_001)}}),/quá lớn/);
 const badStore=new Mem({[notes]:'not json'}),badRows=B.preview(badStore,payload({[notes]:{new:'valid note'}}));
 assert.equal(by(badRows,notes).defaultMode,'keep');assert.throws(()=>B.plan(badRows,{[notes]:'merge'}),/bị lỗi/);assert.equal(B.inspectLocal(badStore).invalid.length,1);
 const stale=new Mem(raw({[notes]:DEST[notes]})),staleRows=B.preview(stale,payload({[notes]:SOURCE[notes],[words]:SOURCE[words]}));stale.setItem(notes,'{}');
 const snapshot=stale.dump();assert.throws(()=>B.apply(stale,B.plan(staleRows,modes(staleRows))),/đã thay đổi/);assert.deepEqual(stale.dump(),snapshot);
 const quota=new Mem(raw({[notes]:DEST[notes]})),qrows=B.preview(quota,payload({[words]:SOURCE[words],[notes]:SOURCE[notes],[reviews]:SOURCE[reviews]})),qb=quota.dump();quota.failKey=reviews;
 assert.throws(()=>B.apply(quota,B.plan(qrows,modes(qrows))),/Đã phục hồi/);assert.deepEqual(quota.dump(),qb);
 console.log('PASS backup core: '+B.keys.length+' exact allowlisted stores, 25 legacy and 9 current V700 keys, clean export/import, old file, merge/keep/replace, history and SRS no overwrite, unknown rejected, stale preview & quota rollback');
}
async function browsers(site){
 const {chromium}=require('playwright'),root=path.resolve(site),types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.png':'image/png'};
 const server=http.createServer((req,res)=>{
  try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error();const stat=fs.statSync(p);if(!stat.isFile())throw Error();res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':stat.size});fs.createReadStream(p).pipe(res)}
  catch{res.writeHead(404);res.end()}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port,route=base+'/v260/tools.html?tab=backup';let browser;
 async function page(seed,mobile=false){
  const context=await browser.newContext({acceptDownloads:true,viewport:{width:mobile?320:1280,height:mobile?700:850},isMobile:mobile,hasTouch:mobile});
  await context.addInitScript(seed=>{if(!sessionStorage.getItem('ec700-backup-test-initialized')){for(const [k,v] of Object.entries(seed))localStorage.setItem(k,v);sessionStorage.setItem('ec700-backup-test-initialized','1')}},seed);
  const p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(route);await p.locator('#backup-count').waitFor();await p.waitForFunction(()=>document.querySelector('#backup-count')?.textContent.includes('kho học được hỗ trợ'));
  return {context,p,errors};
 }
 const read=async p=>p.evaluate(keys=>Object.fromEntries(keys.filter(k=>localStorage.getItem(k)!==null).map(k=>[k,localStorage.getItem(k)])),B.keys);
 const load=async(p,b)=>{await p.locator('#import').setInputFiles({name:'qa-backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(b))});await p.locator('#restore').waitFor();await p.waitForFunction(()=>document.querySelector('#restore-status')?.textContent.includes('Bản sao hợp lệ'))};
 const runRestore=async p=>{await p.locator('#restore').click();await p.waitForFunction(()=>document.querySelector('#restore-status')?.textContent.includes('Đã cập nhật'))};
 const overflow=async p=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'mobile horizontal overflow');
 try{
  browser=await chromium.launch({headless:true,...(process.env.EC700_CHROMIUM_PATH?{executablePath:process.env.EC700_CHROMIUM_PATH}:{}),args:['--no-sandbox']});
  const desktop=await page({...cleanRaw,...unknown});
  const dl=desktop.p.waitForEvent('download');await desktop.p.locator('#export').click();const saved=await dl;const downloaded=JSON.parse(fs.readFileSync(await saved.path(),'utf8'));assert.deepEqual(downloaded.entries,cleanRaw);assert.equal(downloaded.format,B.FORMAT);
  assert.deepEqual(await read(desktop.p),cleanRaw);assert.deepEqual(desktop.errors,[]);await desktop.context.close();
  const phone=await page(unknown,true);const phoneBefore=await read(phone.p);await load(phone.p,downloaded);assert.deepEqual(await read(phone.p),phoneBefore);await overflow(phone.p);
  assert.equal(await phone.p.locator('[data-restore-key]').count(),B.keys.length);await runRestore(phone.p);await overflow(phone.p);assert.deepEqual(await read(phone.p),cleanRaw);assert.equal(await phone.p.evaluate(()=>localStorage.getItem('private-sync-token')),unknown['private-sync-token']);
  // Mini practice pages consume the restored exact keys; no fabricated score.
  if(fs.existsSync(path.join(root,'v700/mini-reading.html'))){
   await phone.p.goto(base+'/v700/mini-reading.html');await phone.p.locator('#stats').waitFor();assert.match(await phone.p.locator('#stats').innerText(),/1\/\d+ đã làm/);
  }
  if(fs.existsSync(path.join(root,'v700/mini-listening.html'))){
   await phone.p.goto(base+'/v700/mini-listening.html');await phone.p.waitForFunction(()=>document.querySelector('#stats')?.textContent.includes('1/10'));assert.match(await phone.p.locator('#stats').innerText(),/1\/10/);
  }
  if(fs.existsSync(path.join(root,'v700/vocab-study.html'))&&fs.existsSync(path.join(root,'study-v25.js'))){
   await phone.p.goto(base+'/v700/vocab-study.html?scope=basket');await phone.p.waitForFunction(()=>document.querySelector('#practice')?.textContent.includes('backup word'),null,{timeout:45000});assert.match(await phone.p.locator('#practice').innerText(),/backup word/);
  }
  assert.deepEqual(phone.errors,[]);await phone.context.close();
  const pc=await page({...raw(DEST),...unknown},true);const existing=await read(pc.p);await load(pc.p,downloaded);assert.deepEqual(await read(pc.p),existing);await overflow(pc.p);
  await runRestore(pc.p);const after=await read(pc.p);assertMerged(Object.fromEntries(Object.entries(after).map(([k,v])=>[k,JSON.parse(v)])));await overflow(pc.p);
  // Explicit replace warning, cancellation by default, and targeted replacement only.
  await load(pc.p,payload({[notes]:{replacement:'explicit QA only'}}));
  await pc.p.locator('[data-restore-key="'+notes+'"]').selectOption('replace');
  assert.equal(await pc.p.locator('#backup-replace-warning').isVisible(),true);assert.equal(await pc.p.locator('#restore').isDisabled(),true);assert.deepEqual(await read(pc.p),after);
  await pc.p.locator('#backup-confirm-replace').check();await runRestore(pc.p);assert.deepEqual(await read(pc.p),{...after,[notes]:JSON.stringify({replacement:'explicit QA only'})});
  const afterReplace=await read(pc.p);
  // Legacy v260 file with no schema/version still previews, skip means zero writes.
  await load(pc.p,{format:B.FORMAT,entries:raw({[notes]:{new:'legacy QA'},'ec-v201-theme':'light'})});
  await pc.p.getByRole('button',{name:'Bỏ qua tất cả'}).click();assert.equal(await pc.p.locator('#restore').isDisabled(),true);assert.deepEqual(await read(pc.p),afterReplace);
  // Unsafe files are refused before any writes.
  await pc.p.locator('#import').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:B.FORMAT,entries:{[notes]:'{}','private-sync-token':'"bad"'}}))});
  await pc.p.waitForFunction(()=>document.querySelector('#restore-status')?.textContent.includes('không được phép'));assert.equal(await pc.p.locator('#restore').count(),0);assert.deepEqual(await read(pc.p),afterReplace);
  assert.deepEqual(pc.errors,[]);await pc.context.close();
  console.log('PASS actual backup route in Chromium desktop & 320px mobile: real download/import, preview before writes, legacy & invalid file, explicit replace, distinct state preservation, mini reading/listening and vocabulary restore where present.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
}
(async()=>{units();if(process.argv[2]!=='--unit'){assert.ok(process.argv[2],'Provide SITE or --unit');await browsers(process.argv[2])}})().catch(e=>{console.error(e);process.exit(1)});
