const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(process.argv[2]),read=p=>fs.readFile(path.join(root,p)),sha=b=>crypto.createHash('sha256').update(b).digest('hex').slice(0,12);
const types={'.html':'text/html; charset=utf-8','.json':'application/json; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.jpg':'image/jpeg','.png':'image/png'};
(async()=>{
 const hub=(await read('v700/index.html')).toString(), app=(await read('v700/app.js')).toString(), reader=(await read('v700/preparation.html')).toString();
 assert.ok(hub.includes('app.js?v=timed-'+sha(await read('v700/app.js'))));assert.equal((app.match(/data-private-reader-entry/g)||[]).length,1);assert.ok(reader.includes('preparation.js?v='+sha(await read('v700/preparation.js'))));assert.ok(reader.includes('Không trộn với 50 đề luyện thi'));
 if(process.argv.includes('--static'))return console.log('PASS static hub link, exact cache pins, public reader source');
 const server=http.createServer(async(req,res)=>{try{let u=new URL(req.url,'http://localhost'),p=path.resolve(root,'.'+decodeURIComponent(u.pathname));if(!p.startsWith(root+path.sep))throw Error('path');const b=await fs.readFile(p);res.writeHead(200,{'Content-Type':types[path.extname(p)]||'application/octet-stream'});res.end(b)}catch{res.writeHead(404);res.end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const {chromium}=require('playwright'),browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 try {const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 for(const r of ['home','listening','reading','vocab','exam','library']){await page.goto(base+'/v700/index.html#'+r);await page.locator('[data-private-reader-entry]').waitFor({timeout:30000});assert.equal(await page.locator('[data-private-reader-entry]').count(),1);assert.equal(await page.locator('[data-private-reader-entry]').getAttribute('href'),'preparation.html');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));}
 await page.goto(base+'/v700/index.html#exam');await page.locator('[data-private-reader-entry]').click();await page.locator('#pack').waitFor();assert.match(await page.locator('h1').innerText(),/Thư viện luyện thi TOEIC/);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert.deepEqual(errors,[]);console.log('PASS mobile entry from six existing hub routes, real link opens local-only reader');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exit(1)})
