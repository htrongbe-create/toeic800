const {chromium}=require('playwright'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png'};
const seeds={'ec-v201-exam-drill-v1':{groups:{'legacy-group':{done:true,correct:1,total:1}},lines:{'legacy-line':{done:true}}},'ec-v700-review-v1':{'question:legacy':{kind:'question',id:'legacy',exam:'LR24',part:2,wrong:true,marked:true}},'ec-v600-strict-1':{LR24:{id:'LR24',submitted:123,result:{correct:173}}},'ec-v600-strict-revisions-1':{r1:{LR24:{id:'LR24',submitted:123,result:{correct:176}}}},'ec-v27-state':{cards:{testword:{term:'testword',vi:'thẻ đã có',due:1337,level:2}},events:[]}};
const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(!p.startsWith(root+path.sep))throw Error();
 const b=await fs.readFile(p),h={'Content-Type':types[path.extname(p)]||'application/octet-stream','Accept-Ranges':'bytes'};
 const r=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);if(r){const a=+r[1],z=Math.min(b.length-1,r[2]?+r[2]:b.length-1);if(a>z){res.writeHead(416);res.end();return}res.writeHead(206,{...h,'Content-Range':'bytes '+a+'-'+z+'/'+b.length,'Content-Length':z-a+1});res.end(req.method==='HEAD'?undefined:b.subarray(a,z+1))}
 else{res.writeHead(200,{...h,'Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}
 }catch{res.writeHead(404);res.end()}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;let browser;
 const idx=JSON.parse(await fs.readFile(path.join(root,'v700/vocab-search-index.json'),'utf8'));const keys=Object.keys(seeds);const latest='LR'+String(idx.stats.releasedExams).padStart(2,'0');
 try{
  browser=await chromium.launch({headless:true,...(process.env.EC_CHROMIUM_PATH?{executablePath:process.env.EC_CHROMIUM_PATH}:{}),args:process.env.EC_CHROMIUM_ARGS?JSON.parse(process.env.EC_CHROMIUM_ARGS):[]});
  const page=await browser.newPage({viewport:{width:390,height:844}}),errors=[],reqs=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>reqs.push(r.url()));
  await page.addInitScript(s=>{if(location.protocol.startsWith('http')&&!localStorage.getItem('vocab-test-seeded')){for(const [k,v] of Object.entries(s))localStorage.setItem(k,JSON.stringify(v));localStorage.setItem('vocab-test-seeded','1')}},seeds);
  const stored=()=>page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,JSON.parse(localStorage.getItem(k))])),keys);
  const noOverflow=()=>page.evaluate(()=>{const d=document.querySelector('#ec700-vocab-search');return document.documentElement.scrollWidth<=innerWidth+1&&(!d?.open||d.scrollWidth<=d.clientWidth+1)});
  const browse=page.locator('[data-vocab-tab="browse"]'),search=page.locator('[data-vocab-tab="search"]'),inp=page.locator('#ec700vs-input'),status=page.locator('#ec700vs-status'),list=page.locator('#ec700vs-list');
  const query=async(q,term,meanings)=>{
   const t=Date.now();await inp.fill(q);await inp.press('Enter');
   const termLoc=list.locator('.ec700vs-entry').filter({has:page.locator('.ec700vs-term',{hasText:new RegExp('^'+term+'$')})}).first();
   await termLoc.waitFor({timeout:45000});if(!await termLoc.evaluate(x=>x.open))await termLoc.locator('summary').click();
   for(const m of meanings)await termLoc.getByText(m,{exact:false}).first().waitFor({timeout:45000});
   assert.ok(await noOverflow(),'Mobile overflow on '+q);console.log('PASS search '+q+' → '+term+' · '+meanings.join(' / ')+' ('+(Date.now()-t)+' ms incl detail)');
  };
  await page.goto(base+'/v700/index.html#home');await page.locator('.ec260-lookup-button').waitFor({timeout:45000});
  assert.ok(!reqs.some(x=>x.includes('vocab-search-index')||x.includes('vocab-search-details')||x.includes('vocab-search.js')),'Lazy search loaded before use');
  assert.ok(await noOverflow(),'Hub horizontal overflow');
  const openStart=Date.now();await page.locator('.ec260-lookup-button').click();await page.locator('#ec700-vocab-search[open]').waitFor();await page.waitForFunction(()=>document.querySelectorAll('.ec700vs-entry').length===16,{},{timeout:45000});
  console.log('PASS lazy summary open '+(Date.now()-openStart)+' ms');assert.ok(reqs.some(x=>x.includes('vocab-search-index')));assert.ok(!reqs.some(x=>x.includes('vocab-search-details')),'Detail shard loaded before opening a result');
  assert.match(await status.innerText(),new RegExp(String(idx.stats.headwords).replace(/(?<=\d)(?=(\d{3})+$)/g,'\\.')));
  await browse.click();assert.equal(await browse.getAttribute('aria-selected'),'true');assert.equal(await list.locator('.ec700vs-entry').count(),16);
  await page.locator('#ec700vs-next').click();assert.match(await page.locator('#ec700vs-page').innerText(),/Trang 2/);
  await page.locator('#ec700vs-scope').selectOption('LR35');assert.match(await page.locator('#ec700vs-page').innerText(),/Trang 1/);assert.ok(await list.locator('.ec700vs-entry').count()>0);
  await page.locator('#ec700vs-scope').selectOption(latest);assert.match(await page.locator('#ec700vs-page').innerText(),/Trang 1/);assert.ok(await list.locator('.ec700vs-entry').count()>0);
  const newest=idx.entries.find(e=>/^[a-z ]+$/.test(e.key)&&e.terms[0]===e.key&&e.senses.some(s=>s.scopes.includes(latest)));
  assert.ok(newest,'No actual glossary for newly released '+latest);
  await search.click();await query(newest.key,newest.terms[0],[newest.senses.find(s=>s.scopes.includes(latest)).vi]);
  console.log('PASS actual newest '+latest+' glossary search and filter');

  await search.click();await page.locator('#ec700vs-scope').selectOption('all');
  await query('produce','produce',['rau quả','sản xuất']);if(process.env.EC_VOCAB_SCREENSHOT)await page.screenshot({path:process.env.EC_VOCAB_SCREENSHOT});
  await query('swing','swing',['xích đu']);
  await query('carton','carton',['hộp bìa']);
  await query('hop bia','carton',['hộp bìa']);
  await query('issue a refund','issue a refund',['hoàn tiền']);
  await query('set aside','set aside',['dành riêng']);
  const morph='cartons';assert.ok(!idx.entries.find(x=>x.key===morph),'Pick another inflection test; exact takes precedence');
  await query(morph,'carton',['hộp bìa']);assert.match(await list.locator('.ec700vs-entry').first().innerText(),/dạng gốc/);
  await inp.fill('zqxvnotaword');await inp.press('Enter');assert.match(await list.innerText(),/Chưa có mục từ phù hợp/);
  assert.ok(await noOverflow());await page.setViewportSize({width:320,height:700});await query('issue a refund','issue a refund',['hoàn tiền']);assert.ok(await noOverflow(),'320px viewport overflow');await page.setViewportSize({width:390,height:844});assert.deepEqual(await stored(),seeds,'Browse/search changed history');
  await page.locator('#ec700vs-close').click();
  // "produce" is actually present in LR01 Reading Part 7 group 9 source.
  await page.goto(base+'/v201/v700.html?skill=reading&exam=LR01&part=7&mode=questions&group=9');
  const inline=page.locator('main [data-ec240-word="produce"]').first();await inline.waitFor({timeout:45000});await inline.click();
  await page.locator('#ec700-vocab-search[open]').waitFor({timeout:45000});await page.locator('#ec700vs-list .ec700vs-entry').first().getByText('rau quả',{exact:false}).first().waitFor({timeout:45000});
  assert.equal(await inp.inputValue(),'produce');assert.ok(await noOverflow());assert.deepEqual(await stored(),seeds);console.log('PASS inline actual LR01 reading word opens full indexed senses');
  await page.locator('#ec700vs-close').click();
  // Dedicated study view links the whole searchable resource without changing its SRS pool.
  await page.goto(base+'/v700/vocab-study.html');await page.locator('[data-full-vocab]').waitFor({timeout:45000});await page.locator('[data-full-vocab]').click();
  await page.locator('#ec700-vocab-search[open]').waitFor();await page.waitForFunction(()=>document.querySelectorAll('.ec700vs-entry').length===16,{},{timeout:45000});assert.equal(await browse.getAttribute('aria-selected'),'true');assert.ok(await noOverflow());await page.locator('#ec700vs-close').click();console.log('PASS vocabulary study view links complete browsing');
  // Strict and guided exam views do not expose newly added lookup.
  const oldreq=reqs.length;
  await page.goto(base+'/v600/strict.html?exam=LR35');await page.waitForFunction(()=>document.querySelector('#exam')?.value==='LR35',{},{timeout:45000});assert.equal(await page.locator('#ec700-vocab-search,.ec260-lookup-button').count(),0);
  assert.equal(await page.evaluate(()=>typeof window.EC700VocabSearch),'undefined');
  await page.goto(base+'/v120/v700.html?tab=exams&exam=LR35');await page.waitForFunction(()=>document.querySelector('main')?.innerText.includes('LR35'),{},{timeout:45000});
  assert.equal(await page.locator('#ec700-vocab-search,.ec260-lookup-button').count(),0);assert.ok(!reqs.slice(oldreq).some(x=>x.includes('vocab-search-index')||x.includes('vocab-search.js')));
  await page.goto(base+'/v600/strict.html?exam='+latest);await page.waitForFunction(id=>document.querySelector('#exam')?.value===id,latest,{timeout:45000});assert.equal(await page.locator('#ec700-vocab-search,.ec260-lookup-button').count(),0);
  await page.goto(base+'/v120/v700.html?tab=exams&exam='+latest);await page.waitForFunction(id=>document.querySelector('main')?.innerText.includes(id),latest,{timeout:45000});assert.equal(await page.locator('#ec700-vocab-search,.ec260-lookup-button').count(),0);assert.ok(!reqs.slice(oldreq).some(x=>x.includes('vocab-search-index')||x.includes('vocab-search.js')));
  assert.deepEqual(await stored(),seeds,'Existing history changed by lookup');
  console.log('PASS strict and guided no vocabulary module/lookup; all seeded histories unchanged');
  await page.goto(base+'/v700/index.html#home');await page.locator('.ec260-lookup-button').click();await page.locator('#ec700-vocab-search[open]').waitFor();await query('obstruct','obstruct',['cản trở']);
  const audioReq=page.waitForRequest(r=>r.url().includes('/v600/audio/v600-word-01-us.mp3'),{timeout:45000});await list.locator('details[open] [data-vocab-say="en-US"]').filter({hasText:'MP3'}).first().click();await audioReq;console.log('PASS existing actual vocabulary MP3 requested by US button');
  await query('swing','swing',['xích đu']);await list.locator('details[open] [data-vocab-save]').first().click();await page.waitForFunction(()=>document.querySelector('#ec700vs-action-status').textContent.includes('Đã lưu'),{},{timeout:45000});
  const after=await stored();assert.deepEqual(after['ec-v27-state'].cards.testword,seeds['ec-v27-state'].cards.testword);assert.equal(after['ec-v27-state'].cards.swing.vi,'xích đu');for(const k of keys.filter(k=>k!=='ec-v27-state'))assert.deepEqual(after[k],seeds[k]);assert.ok(reqs.every(x=>x.startsWith(base+'/')));assert.deepEqual(errors,[]);console.log('PASS explicit SRS save adds selected meaning only, pre-existing card/history unchanged, same-origin requests only, zero page errors');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exit(1)});
