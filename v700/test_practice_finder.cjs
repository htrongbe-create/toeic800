const assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),crypto=require('node:crypto');
const root=path.resolve(process.argv[2]);
const types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.jpg':'image/jpeg','.png':'image/png'};
const server=http.createServer(async(req,res)=>{try{let u=new URL(req.url,'http://localhost'),p=path.resolve(root,'.'+decodeURIComponent(u.pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream','Content-Length':b.length});res.end(req.method==='HEAD'?undefined:b)}catch{res.writeHead(404);res.end()}});
const read=async p=>fs.readFile(path.join(root,p));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,12);
(async()=>{
 const data=JSON.parse(await read('v700/practice-finder-data.json')),bank=JSON.parse(await read('v86/v86-toeic.json'));
 const originals=bank.lessons.filter(g=>g.exam_type==='LR');assert.equal(data.rows.length,5150);assert.equal(originals.length,data.rows.length);
 const groupCounts=new Map();
 for(let i=0;i<originals.length;i++){const g=originals[i],r=data.rows[i],k=g.exam+'/'+g.part;groupCounts.set(k,1+(groupCounts.get(k)||0));
  assert.deepEqual([r.id,r.exam,r.part,r.group,r.count,r.title,r.topic,r.level],[g.id,g.exam,g.part,groupCounts.get(k),g.questions.length,...['title','topic','level'].map(k=>(g[k]||'').trim())]);
  if(r.part===7)assert.equal(r.docs,g.documentCount??g.source.length);
  assert.deepEqual(Object.keys(r).sort(),['id','exam','part','group','count','title','topic','level',...(r.part===7?['docs']:[])].sort());
 }
 const html=(await read('v700/practice-finder.html')).toString(),js=(await read('v700/practice-finder.js')).toString();
 assert.ok(html.includes('practice-finder.js?v='+sha(await read('v700/practice-finder.js'))));assert.ok(html.includes('practice-finder.css?v='+sha(await read('v700/practice-finder.css'))));assert.ok(js.includes('practice-finder-data.json?v='+sha(await read('v700/practice-finder-data.json'))));
 console.log('PASS exact original group metadata and link ordinals, no answers in new index');
 if(process.argv.includes('--static'))return;
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;const {chromium}=require('playwright');const browser=await chromium.launch({headless:true});
 try{
  const phone=await browser.newPage({viewport:{width:320,height:740},hasTouch:true,isMobile:true});const errors=[];phone.on('pageerror',e=>errors.push(e.message));
  await phone.goto(base+'/v700/index.html#listening');await phone.getByRole('link',{name:/Tìm theo chủ đề, trình độ và dạng bài/}).click();
  await phone.waitForFunction(()=>document.querySelector('#status')?.textContent.includes('5150 nhóm'));
  assert.equal(await phone.locator('#skill').inputValue(),'listening');
  await phone.locator('#query').fill('do mat ban go');await phone.locator('#part').selectOption('1');
  const target=phone.locator('[data-group-id="v700-lr50-p1-01"]');await target.waitFor({timeout:20000});
  assert.match(await target.innerText(),/Đo mặt bàn gỗ/);
  assert.ok((await target.getByRole('link',{name:'Nghe chép'}).getAttribute('href')).includes('exam=LR50&part=1&mode=dictation&group=1'));
  assert.ok(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await phone.locator('#reset').click();await phone.locator('#format').selectOption('3');
  assert.equal(await phone.locator('#skill').inputValue(),'reading');assert.equal(await phone.locator('#part').inputValue(),'7');
  assert.match(await phone.locator('#status').innerText(),/^150 nhóm phù hợp/);
  await phone.locator('#query').fill('LR50');assert.match(await phone.locator('#status').innerText(),/^3 nhóm phù hợp/);
  let card=phone.locator('#results .lesson').first(),url=await card.getByRole('link',{name:'Luyện câu hỏi'}).getAttribute('href');assert.ok(url.includes('exam=LR50&part=7&mode=questions&group=13')); 
  const id=await card.getAttribute('data-group-id');await phone.evaluate(id=>localStorage.setItem('ec-v201-exam-drill-v1',JSON.stringify({groups:{[id]:{done:true}}})),id);
  await phone.locator('#progress').selectOption('done');assert.match(await phone.locator('#status').innerText(),/^1 nhóm phù hợp/);
  await phone.locator('#results .lesson').getByRole('link',{name:'Luyện câu hỏi'}).click();await phone.waitForURL(u=>u.searchParams.get('group')==='13');
  await phone.locator('main .question').first().waitFor({timeout:45000});assert.deepEqual(errors,[]);
  console.log('PASS mobile topic accent-free search, actual Part1 link, triple document filters, progress, exact Part7 group route');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
