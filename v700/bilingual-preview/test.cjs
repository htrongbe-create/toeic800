const fs=require('fs'),path=require('path'),http=require('http'),{chromium}=require('playwright'),assert=require('assert/strict');
const dir=__dirname,pack=path.join(dir,'strict-fixture.zip');
const {execFileSync}=require('child_process'),manifest=JSON.parse(execFileSync('unzip',['-p',pack,'manifest.json']));
const catalog=[{id:'ets26a',title:'Synthetic test',manifest:manifest.id,ready:true,size:fs.statSync(pack).size,count:1,base:1,questions:200,kind:'quiz',group:'ets26'}];
const dic={rows:{1:{q:1,part:1,track:'01-01',sourcePage:1,lines:[{label:'A',text:'The clerk checks the sample report.',vi:'Bản dịch minh họa A.'},{label:'B',text:'The trainee sends a sample notification.'},{label:'C',text:'The team reviews a sample memo.'},{label:'D',text:'The worker opens a sample package.'}],vocab:'sample – mẫu'},2:{q:2,part:1,track:'01-02',sourcePage:1,lines:[{label:'A',text:'The test clerk reviews a synthetic report.'},{label:'B',text:'The teacher checks the synthetic exercise.'},{label:'C',text:'The test team writes a sample.'},{label:'D',text:'The worker opens the synthetic package.'}],vocab:'synthetic – mô phỏng'}}};
const ex={rows:{1:{key:'B',correct:'Synthetic B',why:'Reason for B',translation:'Translation',vocab:'Vocab',options:{A:'Why A fails',B:'Why B is right',C:'Wrong C',D:'Wrong D'}},147:{key:'B',correct:'Synthetic B',why:'Synthetic reading reason',translation:'Synthetic translation',vocab:'Synthetic vocab',options:{A:'Wrong A',B:'Right B',C:'Wrong C',D:'Wrong D'},writing:{title:'Synthetic writing',context:'Sample situation',prompt:'Write a reply.',requirements:['First requirement','Second requirement','Third requirement'],model:'Synthetic response model.',vocab:'Sample word'}}}};
const server=http.createServer((req,res)=>{
 const p=req.url;
 if(p=='/') {res.setHeader('Content-Type','text/html');return res.end(fs.readFileSync(path.join(dir,'live-reader.html')))}
 if(p=='/preparation.js'){res.setHeader('Content-Type','application/javascript');return res.end(fs.readFileSync(path.join(dir,'live-reader.js')))}
 if(p=='/api/catalog'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(catalog))}
 if(p.startsWith('/api/dictation/')){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(p.endsWith('/T01')?dic:{rows:{}}))}
 if(p.startsWith('/api/explain/')){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(p.endsWith('/T01')?ex:{rows:{}}))}
 if(p=='/api/pack/ets26a'){
  const r=/bytes=(\d+)-(\d+)/.exec(req.headers.range||'');if(!r){res.statusCode=416;return res.end()}
  let a=+r[1],b=+r[2];res.writeHead(206,{'Content-Range':`bytes ${a}-${b}/${catalog[0].size}`,'Content-Length':b-a+1});return fs.createReadStream(pack,{start:a,end:b}).pipe(res)
 }
 res.statusCode=404;res.end()
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
 try{
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});let errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto('http://127.0.0.1:'+server.address().port); 
  await p.locator('.catalog-grid button').first().click();await p.locator('#qplay').waitFor();await p.waitForFunction(()=>document.querySelector('#audio').src.startsWith('blob:'));
  await p.getByRole('button',{name:'Nghe chép',exact:true}).click();const gap=p.locator('#dict-lines input').first();await gap.waitFor();assert.equal(await gap.inputValue(),'');await gap.tap();assert.equal(await gap.inputValue(),'');
  // No correct words are in an input value until explicitly typed or hinted.
  await gap.fill('wrongword');await p.locator('#dict-check').click();assert.equal(await gap.getAttribute('data-mark'),'wrong');assert.match(await p.locator('#dict-result').innerText(),/từ đúng/);
  await gap.focus();await p.locator('#dict-hint').click();assert.notEqual(await gap.inputValue(),'wrongword');assert.equal(await gap.getAttribute('data-mark'),'hint');
  await p.locator('#dict-replay').click();await p.waitForFunction(()=>document.querySelector('#audio').currentTime>0.1);assert.equal(await p.locator('#audio').evaluate(a=>a.paused),false);
  await p.getByRole('button',{name:'Nghe check',exact:true}).click();let check=p.locator('#dict-lines button');await check.first().waitFor();assert.equal(await check.first().innerText(),'••••');await check.first().tap();assert.notEqual(await check.first().innerText(),'••••');if(await check.count()>1)assert.equal(await check.nth(1).innerText(),'••••');
  await p.getByRole('button',{name:'Nghe full',exact:true}).click();await p.waitForFunction(()=>document.querySelector('#dict-lines').innerText.includes('The trainee sends a sample notification.'));assert.equal(await p.locator('#dict-lines input').count(),0);await p.locator('.dict-vi').first().waitFor();assert.equal(await p.locator('.dict-vi').first().innerText(),'Bản dịch minh họa A.');assert.match(await p.locator('#dict-vi-status').innerText(),/1\/4/);await p.locator('#dict-vi-toggle').click();assert.equal(await p.locator('.dict-vi').count(),0);await p.locator('#dict-vi-toggle').click();assert.equal(await p.locator('.dict-vi').count(),1);await p.getByRole('button',{name:'Nghe chép',exact:true}).click();await p.waitForFunction(()=>document.querySelector('#dict-lines input'));assert.equal(await p.locator('.dict-vi').count(),0);assert.equal(await p.locator('#dict-translation-choice').isVisible(),false);await p.getByRole('button',{name:'Nghe full',exact:true}).click();
  await p.locator('#qnext').click();await p.waitForFunction(()=>document.querySelector('#dict-lines').innerText.includes('The teacher checks the synthetic exercise.'));
  await p.locator('#qprev').click();await p.waitForFunction(()=>document.querySelector('#dict-lines').innerText.includes('The trainee sends a sample notification.'));
  await p.getByRole('button',{name:'Làm câu hỏi',exact:true}).click();assert.equal(await p.locator('#dict-lines').innerText(),'');
  await p.locator('#qanswer button').first().click();await p.locator('#check-question').click();await p.waitForFunction(()=>document.querySelector('#qresult').innerText.includes('Đáp án đúng: B'));
  assert.equal(await p.locator('#writing-bridge').isVisible(),false);
  await p.locator('#part-select').selectOption('7');await p.waitForFunction(()=>document.querySelector('#qselect').value==='147');
  assert.equal(await p.locator('#writing-bridge').isVisible(),false);
  await p.locator('#qanswer button').first().click();await p.locator('#check-question').click();await p.locator('#writing-open').waitFor();
  await p.locator('#writing-open').click();assert.equal(await p.locator('#writing-review-panel').isVisible(),false);assert.equal(await p.locator('#writing-review').isEnabled(),false);
  await p.locator('#writing-draft').fill('Thank you. I will attend. Can I bring a note?');
  await p.locator('#writing-review').click();await p.locator('#writing-model').waitFor();assert.equal(await p.locator('#writing-model').innerText(),'Synthetic response model.');assert.equal(await p.locator('#writing-rubric input').count(),3);
  await p.locator('#writing-close').click();assert.equal(await p.locator('#writing-panel').isVisible(),false);assert.equal(await p.locator('#explain').isVisible(),true);
  await p.locator('#qnext').click();assert.equal(await p.locator('#writing-bridge').isVisible(),false);await p.locator('#qprev').click();await p.locator('#writing-open').waitFor();await p.locator('#writing-open').click();assert.match(await p.locator('#writing-draft').inputValue(),/Thank you/);assert.equal(await p.locator('#writing-review-panel').isVisible(),false);
  assert.deepEqual(errors,[]);console.log('PASS: synthetic fixture, MP3 playing, mobile blanks, check, hint, full, navigation, MCQ grading');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
