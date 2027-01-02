const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const http = require('node:http');
const root = path.resolve(process.argv[2]);
const types = {'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8'};
(async () => {
 const server=http.createServer(async(req,res)=>{
  try {
   const p = path.resolve(root, '.' + new URL(req.url,'http://localhost').pathname);
   if(!p.startsWith(root+path.sep)) {res.writeHead(403);res.end();return;}
   const data=await fs.readFile(p);res.setHeader('content-type',types[path.extname(p)]||'application/octet-stream');res.end(data);
  } catch {res.writeHead(404);res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 let browser;
 try {
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:1366,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  const url='http://127.0.0.1:'+server.address().port+'/v700/index.html';
  await page.goto(url);await page.getByRole('heading',{name:'Hôm nay học gì?',level:1,exact:true}).waitFor();
  const ids=await page.evaluate(()=>window.EC700ExamBank.ids);assert.deepEqual(ids,Array.from({length:ids.length},(_,i)=>'LR'+String(i+1).padStart(2,'0')));assert.ok(ids.length>=24&&ids.length<=50);const N=ids.length;
  const hasFinder=await fs.stat(path.join(root,'v700/practice-finder.html')).then(x=>x.isFile()).catch(()=>false);
  assert.deepEqual(await page.locator('.metric strong').allTextContents(),['0/120','0/'+N,'0/4']);
  await page.evaluate(()=>{localStorage.setItem('english-compass-v120-state-v1',JSON.stringify({course:{1:true,2:true},exams:{LR01:{submitted:123}}}));localStorage.setItem('ec-v600-strict-1',JSON.stringify({LR01:{submitted:456,audioCompleted:true},LR02:{submitted:555,audioCompleted:true},LR03:{submitted:666,audioCompleted:false}}));});
  const old=await page.evaluate(()=>localStorage.getItem('english-compass-v120-state-v1'));
  await page.reload();await page.getByRole('heading',{name:'Hôm nay học gì?',level:1,exact:true}).waitFor();assert.deepEqual(await page.locator('.metric strong').allTextContents(),['2/120','2/'+N,'0/4']);
  await page.locator('#minutes').selectOption('45');await page.locator('#target').selectOption('850');await page.locator('#task-part').check();
  assert.equal(await page.locator('.metric strong').last().innerText(),'1/4');await page.reload();await page.getByRole('heading',{name:'Hôm nay học gì?',level:1,exact:true}).waitFor();
  assert.equal(await page.locator('#target').inputValue(),'850');assert.equal(await page.locator('#minutes').inputValue(),'45');assert.ok(await page.locator('#task-part').isChecked());assert.equal(await page.evaluate(()=>localStorage.getItem('english-compass-v120-state-v1')),old);
  await page.locator('nav a[data-view=listening]').click();await page.getByRole('heading',{name:'Listening · Part 1–4',level:1,exact:true}).waitFor();assert.equal(await page.locator('.card-link').count(),16+Number(hasFinder));if(hasFinder)assert.equal(await page.locator('a[href="practice-finder.html?skill=listening"]').count(),1);assert.equal(await page.locator('a[href="listening-library.html"]').count(),1);
  await page.locator('#practiceExam').selectOption('LR24');await page.locator('#practicePart').selectOption('2');await page.locator('#practiceMode').selectOption('dictation');assert.ok((await page.locator('#practiceOpen').getAttribute('href')).endsWith('skill=listening&exam=LR24&part=2&mode=dictation'));
  await page.locator('nav a[data-view=reading]').click();await page.getByRole('heading',{name:'Reading · Part 5–7',level:1,exact:true}).waitFor();assert.equal(await page.locator('.card-link').count(),15+Number(hasFinder));if(hasFinder)assert.equal(await page.locator('a[href="practice-finder.html?skill=reading"]').count(),1);assert.equal(await page.locator('a[href="grammar-practice.html"]').count(),1);
  await page.locator('#practiceExam').selectOption('LR03');await page.locator('#practicePart').selectOption('7');assert.ok((await page.locator('#practiceOpen').getAttribute('href')).endsWith('skill=reading&exam=LR03&part=7&mode=questions'));
  await page.locator('nav a[data-view=vocab]').click();await page.getByRole('heading',{name:'Từ vựng & câu sai',level:1,exact:true}).waitFor();assert.equal(await page.locator('a[href="vocab-study.html"]').count(),1);assert.equal(await page.locator('a[href="vocab-study.html?scope=basket"]').count(),1);
  await page.locator('nav a[data-view=course]').click();await page.getByRole('heading',{name:'Lộ trình 120 buổi',level:1,exact:true}).waitFor();assert.equal(await page.locator('[data-destination=course]').getAttribute('href'),'../v700/course.html');
  assert.equal(await page.locator('nav a[data-view]').count(),9);
  await page.locator('nav a[data-view=home]').click();await page.getByRole('heading',{name:'Hôm nay học gì?',level:1,exact:true}).waitFor();assert.equal(await page.locator('.four-skills a').count(),4);
  for(const [route,heading,ids,paths] of [
   ['speaking','Speaking · Part 1–5',['sp1','sp2','sp3','sp4','sp5'],Array.from({length:5},(_,i)=>'../speaking-toeic-v700.html?part='+(i+1))],
   ['writing','Writing · Part 1–3',['wr1','wr2','wr3'],Array.from({length:3},(_,i)=>'../writing-v700.html?part='+(i+1))]
  ]){
   await page.locator('.four-skills a[href="#'+route+'"]').click(); await page.getByRole('heading',{name:heading,level:1,exact:true}).waitFor();
   assert.equal(await page.locator('nav a[data-view='+route+']').getAttribute('aria-current'),'page');
   for(let i=0;i<ids.length;i++){assert.equal(await page.locator('[data-destination="'+ids[i]+'"]').getAttribute('href'),paths[i]);}
   assert.equal(await page.locator('[data-destination]').count(),route==='speaking'?13:7);if(route==='speaking'){assert.equal(await page.locator('a[href="shadowing.html"]').count(),1);assert.equal(await page.locator('a[href="../video-v700.html?mode=custom"]').count(),1);}
   await page.reload();await page.getByRole('heading',{name:heading,level:1,exact:true}).waitFor();
   await page.locator('nav a[data-view=home]').click();await page.getByRole('heading',{name:'Hôm nay học gì?',level:1,exact:true}).waitFor();
  }
  await page.locator('nav a[data-view=exam]').click();await page.getByRole('heading',{name:'Thi thử TOEIC',level:1,exact:true}).waitFor();assert.equal(await page.locator('.exam-card').count(),N);assert.equal(await page.locator('[data-destination=sp-format]').count(),1);assert.equal(await page.locator('[data-destination=wr-format]').count(),1);
  await page.locator('#examFilter').selectOption('done');assert.equal(await page.locator('.exam-card').count(),2);
  await page.locator('#examFilter').selectOption('new');assert.equal(await page.locator('.exam-card').count(),N-2);
  await page.locator('#examQuery').fill('LR24');assert.equal(await page.locator('.exam-card').count(),1);assert.equal(await page.locator('.exam-card h3').innerText(),'LR24');assert.ok((await page.locator('.exam-card .secondary').getAttribute('href')).endsWith('exam=LR24'));
  await page.locator('nav a[data-view=library]').click();await page.getByRole('heading',{name:'Thư viện toàn bộ',level:1,exact:true}).waitFor();assert.ok(await page.locator('.card-link').count()>100);
  await page.locator('#libQuery').fill('đóng tàu');assert.ok(await page.locator('.card-link').count()>0);await page.locator('#libGroup').selectOption('settings');assert.equal(await page.locator('.card-link').count(),0);
  await page.locator('#searchButton').click();await page.locator('#searchInput').fill('nghe chép');assert.ok(await page.locator('.result').count()>0);await page.keyboard.press('Escape');await page.locator('#searchDialog').waitFor({state:'hidden'});assert.ok(!await page.locator('#searchDialog').isVisible());await page.locator('#searchButton').click();await page.getByRole('button',{name:'Đóng tìm kiếm'}).click();await page.locator('#searchDialog').waitFor({state:'hidden'});
  const themeBefore=await page.locator('html').getAttribute('data-theme');await page.locator('#themeButton').click();const themeAfter=await page.locator('html').getAttribute('data-theme');assert.notEqual(themeBefore,themeAfter);await page.reload();await page.getByRole('heading',{name:'Thư viện toàn bộ',level:1,exact:true}).waitFor();assert.equal(await page.locator('html').getAttribute('data-theme'),themeAfter);
  await page.locator('nav a[data-view=home]').click();await page.getByRole('heading',{name:'Hôm nay học gì?',level:1,exact:true}).waitFor();await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.locator('nav a[data-view=exam]').click();await page.getByRole('heading',{name:'Thi thử TOEIC',level:1,exact:true}).waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  for(const route of ['speaking','writing']){await page.locator('nav a[data-view='+route+']').click();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
  assert.deepEqual(errors,[]);console.log('PASS: V700 browser smoke, local progress unchanged, daily goal, search and filters, responsive width and theme.');
 } finally {if(browser)await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);process.exitCode=1;});




