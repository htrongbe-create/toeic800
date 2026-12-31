/* Run after assembling a full Pages tree. npm install playwright, then node sw-course-smoke.cjs SITE. */
const{chromium}=require('playwright'), assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http');
const root=path.resolve(process.argv[2]||'.'),types={'.js':'application/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.mp3':'audio/mpeg'};
(async()=>{
 const server=http.createServer(async(req,res)=>{try{const p=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname);if(!p.startsWith(root+path.sep))throw Error();const data=await fs.readFile(p);res.setHeader('Content-Type',types[path.extname(p)]||'application/octet-stream');res.end(data)}catch{res.writeHead(404);res.end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:390,height:844}});const base='http://127.0.0.1:'+server.address().port;
  for(let part=1;part<=5;part++){
   await page.goto(base+'/speaking-toeic-v700.html?part='+part);await page.getByRole('button',{name:'Luyện ngay',exact:true}).first().click();
   await page.locator('.ec700-guide').first().waitFor({state:'visible'});
   assert.equal(await page.locator('.ec700-review').count(),0);
   await page.getByText('1. Dàn ý từng bước',{exact:true}).click();assert.ok(await page.locator('.ec700-steps').isVisible());
   await page.getByRole('button',{name:'Xem mẫu & tiêu chí'}).click();assert.ok(await page.locator('.ec700-review').isVisible());
   assert.ok(!(await page.locator('.ec700-guide').first().evaluate(el=>el.scrollWidth>el.clientWidth+1)),'Guide overflows mobile width');
  }
  for(let part=1;part<=3;part++){
   await page.goto(base+'/writing-v700.html?part='+part);await page.locator('button[data-id]').first().click();
   await page.locator('.ec700-guide').waitFor({state:'visible'});await page.getByText('3. Tự rà yêu cầu trước khi nộp',{exact:true}).click();
   assert.ok(await page.locator('.ec700-checklist input').count()>=3);
   assert.ok(!(await page.locator('.ec700-guide').evaluate(el=>el.scrollWidth>el.clientWidth+1)),'Writing guide overflows mobile width');
   assert.equal(await page.locator('#answer').inputValue(),'');
  }
  await page.goto(base+'/writing-v700.html?part=1');await page.locator('button[data-nav=mock]:visible').first().click();await page.locator('[data-start]').first().click();
  await page.locator('#clock').waitFor({state:'visible'});assert.equal(await page.locator('.ec700-guide').count(),0);
  await page.goto(base+'/v700/course.html');await page.locator('#course-days button').first().waitFor({state:'visible'});
  await page.evaluate(()=>localStorage.setItem('english-compass-v120-state-v1',JSON.stringify({course:{1:true},studio:{},vocab:{},exams:{}})));
  const old=await page.evaluate(()=>localStorage.getItem('english-compass-v120-state-v1'));
  await page.reload();await page.locator('#course-days button').first().waitFor({state:'visible'});
  assert.equal(await page.locator('#course-total').innerText(),'1/120');assert.match(await page.locator('#session').innerText(),/BUỔI 2/);
  await page.locator('input[data-step=theory]').check();await page.reload();await page.locator('input[data-step=theory]').waitFor({state:'visible'});assert.ok(await page.locator('input[data-step=theory]').isChecked());assert.equal(await page.evaluate(()=>localStorage.getItem('english-compass-v120-state-v1')),old);
  await page.locator('#course-week').selectOption('20');assert.match(await page.locator('#session').innerText(),/BUỔI 115/);await page.locator('#next-day').click();assert.match(await page.locator('#session').innerText(),/BUỔI 116/);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('PASS: V700 speaking 5 parts, writing 3, strict writing hidden guides, 120-day course step persistence and read-only legacy progress.');
 }finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
