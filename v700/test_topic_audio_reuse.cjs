/* Full artifact gate. --static-only for sparse source fixtures;
   --media-only --media-root <audited-copy-dir> for isolated clip verification.
   Default requires actual assembled-site media + actual Chromium playback. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto'),assert=require('node:assert/strict'),cp=require('node:child_process');
const site=path.resolve(process.argv[2]),args=process.argv.slice(3),staticOnly=args.includes('--static-only'),mediaOnly=args.includes('--media-only');
const manifestPath=path.join(__dirname,'vocab-topic-audio-reuse.json'),hash=b=>crypto.createHash('sha256').update(b).digest('hex'),raw=fs.readFileSync(manifestPath);
assert.equal(hash(raw),'129fa4273a81cf18ea9783690c297a44520bf904d7a959b441e91c657aa12232');
const audit=JSON.parse(raw),mappings=audit.confirmedMappings,topicRaw=fs.readFileSync(path.join(site,'v700/vocab-topics-data.json')),data=JSON.parse(topicRaw),rows=new Map(data.rows.map(r=>[r.key,r]));
assert.equal(rows.size,3420);assert.equal(mappings.length,11);assert.equal(data.stats.audio,356);
assert.equal(data.dictionarySha,hash(fs.readFileSync(path.join(site,'v700/vocab-search-index.json'))));
const dataTag=hash(topicRaw).slice(0,12),jsRaw=fs.readFileSync(path.join(site,'v700/vocab-topics.js')),jsTag=hash(jsRaw).slice(0,12);
assert.ok(jsRaw.toString().includes("fetch('vocab-topics-data.json?v="+dataTag+"',{cache:'no-cache'})"));
assert.ok(fs.readFileSync(path.join(site,'v700/vocab-topics.html'),'utf8').includes('vocab-topics.js?v='+jsTag));

for(const m of mappings){
 const r=rows.get(m.key);assert.ok(r,m.key);
 assert.equal(r.term,m.expectedTerm);assert.equal(r.pos,m.expectedPOS);assert.equal(r.vi,m.expectedMeaning);assert.equal(r.audioUS,m.proposedAudioUS);
 assert.equal(r.audioUK,'');assert.equal(m.localASR.exact,true);
}
assert.equal(rows.get('caretaker').audioUS,'','Unverified recording must remain unlinked');
console.log('PASS 11 exact target English/POS/Vietnamese and audited existing US paths; 356 recorded terms; caretaker excluded');
function mediaGate(root){
 let bytes=0;
 for(const m of mappings){
  const p=path.resolve(root,m.proposedAudioUS);assert.ok(p.startsWith(root+path.sep));
  const b=fs.readFileSync(p);assert.equal(b.length,m.audioBytes,m.key);assert.equal(hash(b),m.actualAudioSHA256,m.key);
  const probe=cp.execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',p],{encoding:'utf8'});
  const duration=Number(probe.trim());assert.ok(Number.isFinite(duration)&&Math.abs(duration-m.durationSeconds)<.04,m.key+': bad duration '+duration);
  cp.execFileSync('ffmpeg',['-v','error','-xerror','-i',p,'-f','null','-'],{stdio:['ignore','ignore','pipe']});
  bytes+=b.length;
 }
 assert.equal(bytes,75028);
 console.log('PASS all 11 exact existing MP3 hashes, byte lengths, durations and successful full decode; total pre-existing bytes',bytes);
}
if(staticOnly){assert.ok(!mediaOnly&&!args.includes('--media-root'));process.exit(0)}
const override=args.indexOf('--media-root');assert.ok(override<0||mediaOnly,'Default full-site gate cannot redirect media to a separate fixture');
mediaGate(override>=0?path.resolve(args[override+1]):site);
if(mediaOnly)process.exit(0);
const types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg'};
const server=http.createServer((req,res)=>{try{
 const u=new URL(req.url,'http://localhost'),p=path.resolve(site,'.'+decodeURIComponent(u.pathname));if(!p.startsWith(site+path.sep))throw Error('path');const b=fs.readFileSync(p),head={'Content-Type':types[path.extname(p)]||'application/octet-stream','Accept-Ranges':'bytes'};
 const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
 if(range){const a=+range[1],z=Math.min(b.length-1,range[2]?+range[2]:b.length-1);if(a>z){res.writeHead(416);res.end();return}res.writeHead(206,{...head,'Content-Range':'bytes '+a+'-'+z+'/'+b.length,'Content-Length':z-a+1});res.end(req.method==='HEAD'?undefined:b.subarray(a,z+1))}
 else{res.writeHead(200,{...head,'Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}
 }catch{res.writeHead(404);res.end()}});
(async()=>{
 const {chromium}=require('playwright');let browser;await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 try{
  browser=await chromium.launch({headless:true,...(process.env.EC_CHROMIUM_PATH?{executablePath:process.env.EC_CHROMIUM_PATH}:{}),args:process.env.EC_CHROMIUM_ARGS?JSON.parse(process.env.EC_CHROMIUM_ARGS):[]});
  const page=await browser.newPage({viewport:{width:320,height:720}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const dataRequests=[];page.on('request',req=>{const u=new URL(req.url());if(u.pathname==='/v700/vocab-topics-data.json')dataRequests.push(u.searchParams.get('v'))});
  const currentData=()=>page.waitForResponse(r=>{const u=new URL(r.url());return u.pathname==='/v700/vocab-topics-data.json'&&u.searchParams.get('v')===dataTag&&r.ok()},{timeout:45000});
  await page.goto(base+'/v700/index.html#vocab');await page.locator('[data-topic-vocab-link]').waitFor({timeout:45000});let current=currentData();await page.locator('[data-topic-vocab-link]').click();await current;await page.locator('#content').waitFor({state:'visible',timeout:45000});
  current=currentData();await page.reload();await current;await page.locator('#content').waitFor({state:'visible',timeout:45000});
  assert.ok(dataRequests.length>=2&&dataRequests.every(v=>v===dataTag),'Stale/unversioned topic data request');
  await page.locator('#detailFilter').selectOption('audio');assert.match(await page.locator('#selection').innerText(),/^356 mục phù hợp/);await page.locator('#detailFilter').selectOption('all');
  const state=()=>page.evaluate(()=>['ec-v27-state','ec-v700-dict-words-v1'].map(k=>localStorage.getItem(k))),before=await state();
  // For each audited link require a response from the exact original URL
  // and actual HTMLAudioElement onplaying status, not speech synthesis.
  await page.evaluate(()=>{if(window.speechSynthesis)Object.defineProperty(speechSynthesis,'speak',{configurable:true,value:()=>{throw Error('Unexpected device voice instead of recorded MP3')}})});
  for(const m of mappings){
   await page.locator('#search').fill(m.key);
   const item=page.locator('#list .word').filter({has:page.locator('.term',{hasText:new RegExp('^'+m.key+'$')})}).first();
   await item.waitFor({timeout:15000});assert.equal(await item.locator('.meaning').innerText(),m.expectedMeaning);assert.match(await item.locator('[data-action="us"]').innerText(),/MP3 US/);
   assert.match(await item.locator('[data-action="device-us"]').innerText(),/Thử giọng thiết bị US/);
   const res=page.waitForResponse(r=>new URL(r.url()).pathname==='/'+m.proposedAudioUS&&r.ok(),{timeout:15000});
   await item.locator('[data-action="us"]').click();await res;
   await page.waitForFunction(()=>!document.querySelector('#notice').hidden&&document.querySelector('#notice').textContent.includes('Đang phát MP3 US'),{},{timeout:12000});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Mobile overflow '+m.key);
  }
  assert.deepEqual(await state(),before);assert.deepEqual(errors,[]);
  console.log('PASS all 11 original MP3 paths: actual browser response + onplaying in mobile topic route; no device fallback or SRS/basket writes');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exit(1)});
