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
  // Cambridge-style prefix list on real open dictionary and TOEIC bank.
  const suggest=page.locator('#ec700vs-suggestions'),opts=suggest.locator('[role=option]');
  const typed=async(q,expected)=>{await inp.fill('');await inp.fill(q);await suggest.waitFor({timeout:45000});await page.waitForFunction(({q,expected})=>{const s=document.querySelector('#ec700vs-suggestions');const words=[...s.querySelectorAll('[role=option] span')].map(x=>x.textContent);return !s.hidden&&words.every(w=>w.startsWith(q))&&expected.every(w=>words.includes(w))},{q,expected},{timeout:45000});return await opts.locator('span').allTextContents()};
  const h=await typed('h',['hi','hello','have','help','happy']);
  assert.deepEqual(h.slice(0,2),['hi','hello']);assert.equal(new Set(h).size,h.length);assert.ok(h.length>=5&&h.length<=12);assert.ok(await noOverflow());
  await opts.filter({has:page.locator('span',{hasText:/^hello$/})}).click();
  await list.locator('.ec700vs-entry').first().getByText(/Xin chào/).first().waitFor({timeout:45000});
  assert.equal(await inp.inputValue(),'hello');assert.equal(await suggest.isVisible(),false);
  await typed('he',['hello','help']);await inp.press('ArrowDown');assert.equal(await inp.getAttribute('aria-activedescendant'),'ec700vs-option-0');
  const selectedWord=await opts.first().locator('span').innerText();await inp.press('Enter');assert.equal(await inp.inputValue(),selectedWord);assert.equal(await suggest.isVisible(),false);
  await typed('ha',['happy']);await inp.press('Escape');assert.equal(await suggest.isVisible(),false);assert.equal(await page.locator('#ec700-vocab-search[open]').count(),1);
  await inp.fill('h');await inp.fill('ap');await page.waitForFunction(()=>{const s=document.querySelector('#ec700vs-suggestions');return !s.hidden&&[...s.querySelectorAll('[role=option] span')].every(x=>x.textContent.startsWith('ap'))&&s.textContent.includes('apple')},{},{timeout:45000});
  await page.locator('#ec700vs-pos').selectOption('adj');const a=await typed('h',['happy']);assert.ok(!a.includes('hi'));await inp.press('Enter');
  await page.locator('#ec700vs-pos').selectOption('all');await page.setViewportSize({width:320,height:700});
  await typed('h',['hi','hello']);assert.ok(await noOverflow());assert.ok(await opts.first().evaluate(e=>e.getBoundingClientRect().height>=44));
  await opts.filter({has:page.locator('span',{hasText:/^hi$/})}).click();await list.getByText(/Xin chào/).first().waitFor({timeout:45000});assert.ok(await noOverflow());
  await page.setViewportSize({width:390,height:844});await inp.fill('');assert.equal(await suggest.isVisible(),false);
  console.log('PASS Cambridge-style live prefix suggestions: h includes hi/hello/have/help; tap result, keyboard, filters, rapid input, Escape and 320px mobile targets');
  // User's reported basic single-word gap: exact words must precede phrases.
  await query('Hi','hi',['Xin chào']);
  assert.equal(await list.locator('.ec700vs-entry').count(),1);
  await query('hello','hello',['Xin chào']);
  assert.equal(await list.locator('.ec700vs-entry').count(),1);
  await page.locator('#ec700vs-pos').selectOption('adj');await inp.fill('hi');await inp.press('Enter');
  await page.waitForFunction(()=>document.querySelector('#ec700vs-status')?.textContent.includes('Không có nghĩa chính xác phù hợp từ loại'));
  assert.equal(await list.locator('.ec700vs-term').filter({hasText:/^hi$/}).count(),0);
  await page.locator('#ec700vs-pos').selectOption('intj');await query('hi','hi',['Xin chào']);
  assert.match(await list.locator('.ec700vs-entry').first().innerText(),/Thán từ/);
  await page.locator('#ec700vs-pos').selectOption('all');
  await query('apple','apple',['Quả táo']);await query('happy','happy',['hạnh phúc']);await query('hello','hello',['Xin chào']);
  await query('children','children',['Đứa bé, đứa trẻ']);
  await page.locator('#ec700vs-scope').selectOption('single');await query('hello','hello',['Xin chào']);
  assert.equal((await list.locator('.ec700vs-term').first().innerText()),'hello');
  await page.locator('#ec700vs-scope').selectOption('all');
  await query('counter','counter',['quầy']);await list.locator('[data-single-open="counter"]').first().click();await query('counter','counter',['Quầy giao dịch','Phản bác']);
  await page.locator('#ec700vs-scope').selectOption('all');
  console.log('PASS broad open single-word exact-first vocabulary hi/hello, noun/adj/verb/interjection, children base form, and additional counter meanings');
  await query('produce','produce',['rau quả','sản xuất']);if(process.env.EC_VOCAB_SCREENSHOT)await page.screenshot({path:process.env.EC_VOCAB_SCREENSHOT});
  await page.locator('#ec700vs-pos').selectOption('n');await query('produce','produce',['rau quả']);
  await query('removal','removal',['việc gỡ bỏ','việc loại bỏ']);assert.match(await list.locator('.ec700vs-entry').first().innerText(),/Danh từ/);
  await query('produce','produce',['rau quả']);

  assert.ok(!(await list.locator('.ec700vs-entry').first().locator('.ec700vs-sense h3').allTextContents()).some(t=>t.includes('sản xuất')),'Noun filter includes verb sense');
  await page.locator('#ec700vs-pos').selectOption('v');await query('produce','produce',['sản xuất']);
  assert.ok(!(await list.locator('.ec700vs-entry').first().locator('.ec700vs-sense h3').allTextContents()).some(t=>t.includes('rau quả')),'Verb filter includes noun sense');
  await page.locator('#ec700vs-pos').selectOption('adj');await query('productive','productive',['có năng suất']);
  await page.locator('#ec700vs-pos').selectOption('adv');await query('productively','productively',['có năng suất']);
  await page.locator('#ec700vs-pos').selectOption('prep');await query('in accordance with','in accordance with',['phù hợp với']);
  await page.locator('#ec700vs-pos').selectOption('all');
  await query('productively','productively',['có năng suất']);
  await list.locator('[data-related-term="productive"]').first().click();
  await page.waitForFunction(()=>document.querySelector('#ec700vs-input').value==='productive');
  await query('productive','productive',['có năng suất']);
  console.log('PASS POS sense filters, authored TOEIC word forms and family navigation');
  await query('swing','swing',['xích đu']);
  await query('carton','carton',['hộp bìa']);
  await query('hop bia','carton',['hộp bìa']);
  await query('issue a refund','issue a refund',['hoàn tiền']);
  await query('set aside','set aside',['dành riêng']);
  const morph='cartons';assert.ok(!idx.entries.find(x=>x.key===morph),'Pick another inflection test; exact takes precedence');
  await query(morph,'carton',['hộp bìa']);assert.match(await list.locator('.ec700vs-entry').first().innerText(),/dạng gốc/);
  await inp.fill('zqxvnotaword');await inp.press('Enter');await list.getByText(/Chưa có mục từ phù hợp/).waitFor({timeout:45000});assert.match(await list.innerText(),/Chưa có mục từ phù hợp/);
  assert.ok(await noOverflow());await page.setViewportSize({width:320,height:700});await query('issue a refund','issue a refund',['hoàn tiền']);assert.ok(await noOverflow(),'320px viewport overflow');await page.setViewportSize({width:390,height:844});assert.deepEqual(await stored(),seeds,'Browse/search changed history');
  await page.locator('#ec700vs-close').click();
  // "produce" is actually present in LR01 Reading Part 7 group 9 source.
  await page.goto(base+'/v201/v700.html?skill=reading&exam=LR01&part=7&mode=questions&group=9');
  const inline=page.locator('main [data-ec240-word="produce"]').first();await inline.waitFor({timeout:45000});await inline.click();
  await page.locator('#ec700-quick:not([hidden])').waitFor({timeout:45000});
  await page.locator('#ec700q-body').getByText('rau quả',{exact:false}).first().waitFor({timeout:45000});
  await page.locator('#ec700q-body').getByText('sản xuất',{exact:false}).first().waitFor({timeout:45000});
  assert.ok(await page.locator('#ec700-quick').evaluate(e=>{const b=e.getBoundingClientRect();return b.x>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1}));
  const sense=page.locator('#ec700q-sense');await sense.waitFor({timeout:45000});
  assert.equal(await page.locator('#ec700q-actions [data-vocab-basket]').count(),0,'Ambiguous word must not silently pick sense zero');
  const noun=await sense.locator('option').filter({hasText:/rau quả/}).first().getAttribute('value');
  await sense.selectOption(noun);await page.locator('#ec700q-actions [data-vocab-basket="'+noun+'"]').click();
  await page.waitForFunction(()=>document.querySelector('#ec700q-status').textContent.includes('Đã thêm vào giỏ'));
  const savedNoun=await page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v700-dict-words-v1')).produce);
  assert.equal(savedNoun.term,'produce');assert.match(savedNoun.pos,/^n/i);assert.match(savedNoun.vi,/rau quả/);
  const verb=await sense.locator('option').filter({hasText:/sản xuất/}).first().getAttribute('value');
  await sense.selectOption(verb);await page.locator('#ec700q-actions [data-vocab-basket="'+verb+'"]').click();
  await page.waitForFunction(()=>document.querySelector('#ec700q-status').textContent.includes('nghĩa khác')&&document.querySelector('#ec700q-status').textContent.includes('Không ghi đè'));
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('ec-v700-dict-words-v1')).produce),savedNoun);
  await page.locator('#ec700q-more').click();
  await page.locator('#ec700-vocab-search[open]').waitFor({timeout:45000});await page.locator('#ec700vs-list .ec700vs-entry').first().getByText('rau quả',{exact:false}).first().waitFor({timeout:45000});
  assert.equal(await inp.inputValue(),'produce');assert.ok(await noOverflow());assert.deepEqual(await stored(),seeds);console.log('PASS inline actual LR01 reading word opens full indexed senses');
  await page.locator('#ec700vs-close').click();
  // Selectionchange is how touch selection handles and keyboard selection are reported.
  await page.evaluate(()=>{const start=[...document.querySelectorAll('main [data-ec240-word]')].find(x=>x.dataset.ec240Word==='Advance'&&x.nextElementSibling?.dataset.ec240Word==='registration');
   if(!start)throw Error('Expected actual text from LR01 P7');
   const end=start.nextElementSibling;const r=document.createRange();r.setStart(start.firstChild,0);r.setEnd(end.firstChild,end.textContent.length);const sel=getSelection();sel.removeAllRanges();sel.addRange(r);
  });
  await page.locator('#ec700-quick:not([hidden])').waitFor({timeout:45000});
  await page.locator('#ec700q-body').getByText('việc đăng ký trước',{exact:false}).first().waitFor({timeout:45000});
  assert.match(await page.locator('#ec700q-title').innerText(),/Advance registration/i);
  assert.equal(await page.locator('#ec700-vocab-search[open]').count(),0);
  await page.locator('#ec700q-close').click();await page.waitForTimeout(500);
  assert.equal(await page.locator('#ec700-quick:not([hidden])').count(),0,'dismissed selection reopened');
  await page.evaluate(()=>getSelection().removeAllRanges());
  // Real desktop selection in a fresh page; center the actual visible text
  // to avoid a sticky toolbar or residual modal focus covering the pointer.
  const desk=await browser.newPage({viewport:{width:1100,height:800}});
  const selectionFailures=[];
  try{
   await desk.goto(base+'/v201/v700.html?skill=reading&exam=LR01&part=7&mode=questions&group=9');
   const start=desk.locator('main [data-ec240-word="produce"]').first();
   await start.waitFor({timeout:45000});
   assert.equal(await start.getAttribute('tabindex'),null,'Inline word must not become a focusable button that collapses text drag');
   await start.evaluate(e=>e.scrollIntoView({block:'center',inline:'nearest'}));
   const geometry=await start.evaluate(e=>{
    const end=e.nextElementSibling;if(end?.dataset.ec240Word!=='market')throw Error('Expected adjacent market word');
    const a=e.getBoundingClientRect(),b=end.getBoundingClientRect(),from={x:a.left+0.5,y:a.top+a.height/2};
    // Inline span edges may hit the containing paragraph (the actual text remains
    // selectable), so use caret geometry, not a subpixel hit-target assumption.
    const caret=p=>{const r=document.caretRangeFromPoint?.(p.x,p.y);return r?{node:r.startContainer,offset:r.startOffset}:null};
    const y=b.top+b.height/2,last=end.firstChild;
    const candidates=[0.5,1,1.5,2,2.5,3,3.5,4].map(n=>({x:b.right-n,y}));
    const to=candidates.find(p=>{const c=caret(p);return c?.node===last&&c.offset===last.textContent.length})||{x:b.right-1.5,y};
    const hit=p=>document.elementFromPoint(p.x,p.y);const c=caret(to);
    return {from,to,fromOK:e.contains(hit(from))||hit(from)===e.parentElement,toOK:end.contains(hit(to))||hit(to)===end.parentElement,fromHit:hit(from)?.outerHTML.slice(0,140),toHit:hit(to)?.outerHTML.slice(0,140),endCaret:c?.offset,endText:c?.node?.textContent?.slice(0,50),select:getComputedStyle(e).userSelect};
   });
   console.log('Desktop drag geometry:',JSON.stringify(geometry));assert.ok(geometry.fromOK&&geometry.toOK,'Target text is covered or outside the visible viewport');
   await desk.mouse.move(geometry.from.x,geometry.from.y);await desk.mouse.down();await desk.mouse.move(geometry.to.x,geometry.to.y,{steps:12});await desk.mouse.up();
   const selected=await desk.evaluate(()=>({text:getSelection()?.toString(),anchor:getSelection()?.anchorNode?.parentElement?.outerHTML.slice(0,140),focus:getSelection()?.focusNode?.parentElement?.outerHTML.slice(0,140)}));console.log('Desktop actual selection:',JSON.stringify(selected));assert.match(selected.text,/produce market/i,'Actual pointer selection not the expected phrase');
   await desk.locator('#ec700-quick:not([hidden])').waitFor({timeout:12000});
   await desk.locator('#ec700q-body').getByText('chợ nông sản',{exact:false}).first().waitFor({timeout:12000});
   assert.match(await desk.locator('#ec700q-title').innerText(),/produce market/i);
   await desk.locator('#ec700q-close').click();console.log('PASS actual desktop drag across produce market');
  }catch(e){selectionFailures.push(String(e));console.error('DESKTOP SELECTION FAILED:',e)}finally{await desk.close()}
  await page.setViewportSize({width:320,height:700});
  await page.goto(base+'/v201/v700.html?skill=listening&exam=LR50&part=4&mode=full&group=1');
  const word=page.locator('main [data-ec240-word="contractors"]').first();
  await word.waitFor({timeout:45000});await word.click();
  await page.locator('#ec700-quick:not([hidden])').waitFor({timeout:45000});
  await page.locator('#ec700q-body').getByText('nhà thầu',{exact:false}).first().waitFor({timeout:45000});
  assert.ok(await page.locator('#ec700-quick').evaluate(e=>{const b=e.getBoundingClientRect();return b.x>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1&&e.scrollWidth<=e.clientWidth+1}));
  await page.locator('#ec700q-close').click();
  await page.setViewportSize({width:390,height:844});
  await page.goto(base+'/v700/index.html#vocab');await page.locator('main [data-full-vocab]').click();await page.locator('#ec700-vocab-search[open]').waitFor({timeout:45000});
  assert.equal(await browse.getAttribute('aria-selected'),'true');await page.locator('#ec700vs-close').click();
  console.log('PASS actual mobile selection in LR01, latest real Listening script and direct whole glossary');
  // Actual iPhone screenshot route: Part 5 LR01, first question, workshop.
  // Native touch menu may consume pointerup; emulate that selection event sequence
  // in a real Chromium touch-capable context.
  const phone=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  try{
   await phone.goto(base+'/v201/v700.html?skill=reading&exam=LR01&part=5&mode=questions&group=1');
   await phone.waitForFunction(()=>document.querySelector('main')?.innerText.includes('The reception desk remains staffed'),{},{timeout:45000});
   await phone.evaluate(()=>{
    const main=document.querySelector('main'),walker=document.createTreeWalker(main,NodeFilter.SHOW_TEXT);
    let t;while(t=walker.nextNode()){const i=t.textContent.indexOf('workshop');if(i<0)continue;const e=t.parentElement;if(!e.getClientRects().length)continue;
     e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',isPrimary:true}));
     const r=document.createRange();r.setStart(t,i);r.setEnd(t,i+8);const sel=getSelection();sel.removeAllRanges();sel.addRange(r);return;
    }throw Error('Exact visible workshop word missing');
   });
   await phone.locator('#ec700-quick:not([hidden])').waitFor({timeout:45000});
   await phone.locator('#ec700q-body').getByText('hội thảo thực hành',{exact:false}).first().waitFor({timeout:45000});
   assert.equal(await phone.locator('#ec700q-title').innerText(),'workshop');
   assert.ok(await phone.locator('#ec700-quick').evaluate(e=>{const b=e.getBoundingClientRect();return b.x>=0&&b.right<=innerWidth+1&&b.bottom<=innerHeight+1}));
   assert.equal(await phone.locator('#ec700-vocab-search[open]').count(),0);
   await phone.locator('#ec700q-actions').waitFor({timeout:45000});
   if(await phone.locator('#ec700q-sense').count()){const value=await phone.locator('#ec700q-sense option').filter({hasText:/hội thảo thực hành/}).first().getAttribute('value');await phone.locator('#ec700q-sense').selectOption(value)}
   await phone.locator('#ec700q-actions > .ec700vs-actions [data-vocab-say="en-US"]').click();
   await phone.waitForFunction(()=>/Giọng thiết bị|Đang phát MP3/.test(document.querySelector('#ec700q-status')?.textContent||''),{},{timeout:45000});
   await phone.locator('#ec700q-close').click();assert.equal(await phone.locator('#ec700-quick:not([hidden])').count(),0);
   await phone.evaluate(()=>{
    const walker=document.createTreeWalker(document.querySelector('main'),NodeFilter.SHOW_TEXT);let t;
    while(t=walker.nextNode()){const i=t.textContent.indexOf('evening');if(i<0||!t.parentElement.getClientRects().length)continue;t.parentElement.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerType:'touch',isPrimary:true}));const r=document.createRange();r.setStart(t,i);r.setEnd(t,i+7);const sel=getSelection();sel.removeAllRanges();sel.addRange(r);return}throw Error('Actual evening word missing');
   });
   await phone.locator('#ec700-quick:not([hidden])').waitFor({timeout:45000});
   assert.equal(await phone.locator('#ec700q-title').innerText(),'evening');
   await phone.locator('#ec700q-body').getByText(/Buổi chiều/).first().waitFor({timeout:45000});
   console.log('PASS actual LR01 Part5 previously missing single word evening: touch selection, open Vietnamese noun meaning');
   await phone.locator('#ec700q-close').click();
  }finally{await phone.close()}
  console.log('PASS actual LR01 Part 5 workshop selection in touch-capable browser with native-style selection and no pointerup');
  // The user's iPhone example selects a word in a grammar-practice prompt.
  await page.goto(base+'/v700/grammar-practice.html');
  await page.waitForFunction(()=>!document.querySelector('#start-round').disabled&&document.querySelector('#stat-total').textContent!=='—',{},{timeout:45000});
  await page.locator('#start-round').click();
  await page.locator('#practice .question').waitFor({timeout:45000});
  const grammarWords=idx.entries.filter(e=>/^[A-Za-z]{3,}$/.test(e.key)&&e.senses.some(s=>s.pos)).map(e=>e.key);
  const selected=await page.evaluate(words=>{const p=document.querySelector('#practice .question'),t=p.firstChild;
   const match=[...t.textContent.matchAll(/[A-Za-z]{3,}/g)].find(m=>words.includes(m[0].toLowerCase()));if(!match)throw Error('No actual known grammar term');
   const r=document.createRange();r.setStart(t,match.index);r.setEnd(t,match.index+match[0].length);const sel=getSelection();sel.removeAllRanges();sel.addRange(r);return match[0];
  },grammarWords);
  await page.locator('#ec700-quick:not([hidden])').waitFor({timeout:45000});
  assert.equal(await page.locator('#ec700q-title').innerText(),selected);
  await page.locator('#ec700q-body .ec700q-meaning').first().waitFor({timeout:45000});
  assert.equal(await page.locator('#practice .feedback').count(),0,'Quick lookup revealed grammar answer explanation');
  await page.locator('#ec700q-close').click();console.log('PASS selectable actual Part 5 grammar question, answers stay hidden until submitted');
  // Dedicated study view links the whole searchable resource without changing its SRS pool.
  await page.goto(base+'/v700/vocab-study.html');await page.locator('[data-full-vocab]').waitFor({timeout:45000});await page.locator('[data-full-vocab]').click();
  await page.locator('#ec700-vocab-search[open]').waitFor();await page.waitForFunction(()=>document.querySelectorAll('.ec700vs-entry').length===16,{},{timeout:45000});assert.equal(await browse.getAttribute('aria-selected'),'true');assert.ok(await noOverflow());await page.locator('#ec700vs-close').click();console.log('PASS vocabulary study view links complete browsing');
  // Strict and guided exam views do not expose newly added lookup.
  const oldreq=reqs.length;
  await page.goto(base+'/v600/strict.html?exam=LR35');await page.waitForFunction(()=>document.querySelector('#exam')?.value==='LR35',{},{timeout:45000});assert.equal(await page.locator('#ec700-vocab-search,.ec260-lookup-button,#ec700-quick').count(),0);
  assert.equal(await page.evaluate(()=>typeof window.EC700VocabSearch),'undefined');await page.evaluate(()=>{const el=document.querySelector('main')||document.body;const r=document.createRange();r.selectNodeContents(el);const sel=getSelection();sel.removeAllRanges();sel.addRange(r)});await page.waitForTimeout(450);assert.equal(await page.locator('#ec700-quick').count(),0);
  await page.goto(base+'/v120/v700.html?tab=exams&exam=LR35');await page.waitForFunction(()=>document.querySelector('main')?.innerText.includes('LR35'),{},{timeout:45000});
  assert.equal(await page.locator('#ec700-vocab-search,.ec260-lookup-button,#ec700-quick').count(),0);assert.ok(!reqs.slice(oldreq).some(x=>x.includes('vocab-search-index')||x.includes('vocab-search.js')||x.includes('/single-words/')));
  await page.goto(base+'/v600/strict.html?exam='+latest);await page.waitForFunction(id=>document.querySelector('#exam')?.value===id,latest,{timeout:45000});assert.equal(await page.locator('#ec700-vocab-search,.ec260-lookup-button,#ec700-quick').count(),0);
  await page.goto(base+'/v120/v700.html?tab=exams&exam='+latest);await page.waitForFunction(id=>document.querySelector('main')?.innerText.includes(id),latest,{timeout:45000});assert.equal(await page.locator('#ec700-vocab-search,.ec260-lookup-button,#ec700-quick').count(),0);assert.ok(!reqs.slice(oldreq).some(x=>x.includes('vocab-search-index')||x.includes('vocab-search.js')||x.includes('/single-words/')));
  assert.deepEqual(await stored(),seeds,'Existing history changed by lookup');
  console.log('PASS strict and guided no vocabulary module/lookup; all seeded histories unchanged');
  await page.goto(base+'/v700/index.html#home');await page.locator('.ec260-lookup-button').click();await page.locator('#ec700-vocab-search[open]').waitFor();await query('obstruct','obstruct',['cản trở']);
  const audioReq=page.waitForRequest(r=>r.url().includes('/v600/audio/v600-word-01-us.mp3'),{timeout:45000});await list.locator('details[open] [data-vocab-say="en-US"]').filter({hasText:'MP3'}).first().click();await audioReq;console.log('PASS existing actual vocabulary MP3 requested by US button');
  await query('swing','swing',['xích đu']);await list.locator('details[open] [data-vocab-save]').first().click();await page.waitForFunction(()=>document.querySelector('#ec700vs-action-status').textContent.includes('Đã lưu'),{},{timeout:45000});
  const after=await stored();assert.deepEqual(after['ec-v27-state'].cards.testword,seeds['ec-v27-state'].cards.testword);assert.equal(after['ec-v27-state'].cards.swing.vi,'xích đu');for(const k of keys.filter(k=>k!=='ec-v27-state'))assert.deepEqual(after[k],seeds[k]);assert.ok(reqs.every(x=>x.startsWith(base+'/')));assert.deepEqual(errors,[]);assert.deepEqual(selectionFailures,[],'Actual desktop drag must pass');console.log('PASS explicit SRS save adds selected meaning only, pre-existing card/history unchanged, same-origin requests only, zero page errors');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exit(1)});
